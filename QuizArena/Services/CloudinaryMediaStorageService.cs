using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.Extensions.Logging;
using QuizArena.Interfaces;

namespace QuizArena.Services
{
    /// <summary>
    /// Exclusive image storage backed by Cloudinary. There is no local filesystem
    /// fallback: when Cloudinary is disabled, misconfigured or unreachable the upload
    /// fails and the caller keeps the previous image reference.
    /// </summary>
    public sealed class CloudinaryMediaStorageService : IMediaStorageService
    {
        // The persisted URL columns are nvarchar(500). Cloudinary secure URLs for the
        // folders below are ~120 characters, so this is a defensive guard only.
        private const int MaxStoredUrlLength = 500;

        private static readonly HashSet<string> AllowedExtensions =
            new(StringComparer.OrdinalIgnoreCase) { ".png", ".jpg", ".jpeg", ".gif", ".webp" };

        private static readonly string[] OwnedFolders =
        {
            "quizarena/avatars",
            "quizarena/questions",
            "quizarena/options",
        };

        private readonly CloudinaryOptions _options;
        private readonly ILogger<CloudinaryMediaStorageService> _logger;
        private readonly Cloudinary? _cloudinary;

        public CloudinaryMediaStorageService(
            CloudinaryOptions options,
            ILogger<CloudinaryMediaStorageService> logger)
        {
            _options = options;
            _logger = logger;

            if (!options.CanUpload)
            {
                return;
            }

            var account = new Account(options.CloudName, options.ApiKey, options.ApiSecret);
            _cloudinary = new Cloudinary(account);
        }

        public bool IsAvailable => _cloudinary is not null;

        public async Task<MediaUploadResult> UploadAsync(
            Stream content,
            string extension,
            MediaKind kind,
            CancellationToken cancellationToken = default)
        {
            if (_cloudinary is null)
            {
                // Never leak whether the credentials exist; the cause is operational.
                return MediaUploadResult.Failed(
                    "Image uploads are temporarily unavailable. Please try again later.");
            }

            if (content is null || !content.CanRead)
            {
                return MediaUploadResult.Failed("Choose an image file to upload.");
            }

            var normalized = (extension ?? string.Empty).Trim().ToLowerInvariant();
            if (normalized == ".jpeg") normalized = ".jpg";
            if (!AllowedExtensions.Contains(normalized))
            {
                return MediaUploadResult.Failed("Use a PNG, JPEG, WebP or GIF image.");
            }

            var folder = FolderFor(kind);
            // Server-controlled identifier: the client filename is never used.
            var publicId = Guid.NewGuid().ToString("N");

            var uploadParams = new ImageUploadParams
            {
                File = new FileDescription($"{publicId}{normalized}", content),
                PublicId = publicId,
                Folder = folder,
                UniqueFilename = false,
                Overwrite = false,
                UseFilename = false,
                Invalidate = true,
            };

            try
            {
                var result = await _cloudinary.UploadAsync(uploadParams, cancellationToken);
                var url = result?.SecureUrl?.ToString();
                var publicIdResult = result?.PublicId;

                if (result is null ||
                    !string.IsNullOrWhiteSpace(result.Error?.Message) ||
                    string.IsNullOrWhiteSpace(url))
                {
                    _logger.LogWarning(
                        "Cloudinary upload failed for {Kind}: {Reason}",
                        kind,
                        result?.Error?.Message ?? "no secure URL returned");
                    return MediaUploadResult.Failed(
                        "The image could not be uploaded. Please check the file and try again.");
                }

                if (url.Length > MaxStoredUrlLength)
                {
                    // Never truncate a stored URL. The asset is unreferenced, so clean it up.
                    _logger.LogWarning(
                        "Cloudinary returned a URL longer than the {Max} character column for {Kind}.",
                        MaxStoredUrlLength, kind);
                    await DestroyOwnedAssetAsync(publicIdResult ?? $"{folder}/{publicId}", cancellationToken);
                    return MediaUploadResult.Failed(
                        "The uploaded image address is too long to store. Please use a smaller image.");
                }

                return MediaUploadResult.Ok(url, publicIdResult ?? $"{folder}/{publicId}");
            }
            catch (OperationCanceledException)
            {
                throw;
            }
            catch (Exception ex)
            {
                // Only the exception type is logged: SDK errors may carry a signed
                // request URL. Credentials themselves are never logged.
                _logger.LogError("Cloudinary upload failed for {Kind} ({ErrorType}).", kind, ex.GetType().Name);
                return MediaUploadResult.Failed(
                    "The image could not be uploaded. Please try again.");
            }
        }

        public async Task<bool> DeleteIfApplicationOwnedAsync(
            string? url,
            CancellationToken cancellationToken = default)
        {
            if (_cloudinary is null || string.IsNullOrWhiteSpace(url))
            {
                return false;
            }

            var publicId = TryResolveOwnedPublicId(url);
            if (publicId is null)
            {
                // External URLs and anything we did not generate are never touched.
                return false;
            }

            return await DestroyOwnedAssetAsync(publicId, cancellationToken);
        }

        private async Task<bool> DestroyOwnedAssetAsync(string publicId, CancellationToken cancellationToken)
        {
            if (_cloudinary is null || string.IsNullOrWhiteSpace(publicId))
            {
                return false;
            }

            try
            {
                cancellationToken.ThrowIfCancellationRequested();
                var result = await _cloudinary.DestroyAsync(new DeletionParams(publicId)
                {
                    ResourceType = ResourceType.Image,
                    Invalidate = true,
                });

                var outcome = result?.Result;
                var succeeded = string.Equals(outcome, "ok", StringComparison.OrdinalIgnoreCase) ||
                                string.Equals(outcome, "not found", StringComparison.OrdinalIgnoreCase);

                if (!succeeded)
                {
                    _logger.LogWarning(
                        "Cloudinary delete did not remove an application-owned asset: {Reason}",
                        result?.Error?.Message ?? outcome ?? "unknown result");
                }

                return succeeded;
            }
            catch (OperationCanceledException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    "Cloudinary delete failed for an application-owned asset ({ErrorType}).",
                    ex.GetType().Name);
                return false;
            }
        }

        private static string FolderFor(MediaKind kind) => kind switch
        {
            MediaKind.Avatar => "quizarena/avatars",
            MediaKind.Question => "quizarena/questions",
            MediaKind.AnswerOption => "quizarena/options",
            _ => throw new ArgumentOutOfRangeException(nameof(kind)),
        };

        /// <summary>
        /// Resolves a public ID only when the URL is provably one of our own uploads:
        /// https, res.cloudinary.com, our cloud name, our folder, and a 32-hex
        /// server-generated name. Anything else returns null and is never deleted.
        /// </summary>
        private string? TryResolveOwnedPublicId(string url)
        {
            if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri) ||
                uri.Scheme != Uri.UriSchemeHttps ||
                !string.Equals(uri.Host, "res.cloudinary.com", StringComparison.OrdinalIgnoreCase) ||
                uri.Query.Length > 0)
            {
                return null;
            }

            var prefix = $"/{_options.CloudName}/image/upload/";
            var path = uri.AbsolutePath;
            if (!path.StartsWith(prefix, StringComparison.Ordinal))
            {
                return null;
            }

            var remainder = path[prefix.Length..];

            // Optional delivery version segment: v1234567890/
            if (remainder.StartsWith('v'))
            {
                var slash = remainder.IndexOf('/');
                if (slash > 1 && slash - 1 <= 12 && remainder[1..slash].All(char.IsDigit))
                {
                    remainder = remainder[(slash + 1)..];
                }
            }

            var extension = Path.GetExtension(remainder);
            if (!AllowedExtensions.Contains(extension))
            {
                return null;
            }

            var id = remainder[..^extension.Length];
            var lastSlash = id.LastIndexOf('/');
            if (lastSlash <= 0) return null;

            var folder = id[..lastSlash];
            var name = id[(lastSlash + 1)..];

            if (!OwnedFolders.Contains(folder, StringComparer.Ordinal))
            {
                return null;
            }

            if (name.Length != 32 || !name.All(IsLowerHex))
            {
                return null;
            }

            return id;
        }

        private static bool IsLowerHex(char c) =>
            c is >= '0' and <= '9' or >= 'a' and <= 'f';
    }
}
