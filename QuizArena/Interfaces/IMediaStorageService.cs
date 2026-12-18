namespace QuizArena.Interfaces
{
    /// <summary>
    /// Logical purpose of an uploaded image. The server maps each value to a fixed
    /// Cloudinary folder; clients can never choose or inject a destination.
    /// </summary>
    public enum MediaKind
    {
        Avatar,
        Question,
        AnswerOption,
    }

    /// <summary>Outcome of a media upload. Failures never fall back to local storage.</summary>
    public sealed class MediaUploadResult
    {
        private MediaUploadResult() { }

        public bool Succeeded { get; private init; }
        public string? Url { get; private init; }
        public string? PublicId { get; private init; }
        public string? Error { get; private init; }

        public static MediaUploadResult Ok(string url, string publicId) =>
            new() { Succeeded = true, Url = url, PublicId = publicId };

        public static MediaUploadResult Failed(string error) =>
            new() { Succeeded = false, Error = error };
    }

    /// <summary>
    /// Exclusive storage provider for user-uploaded images. The implementation is
    /// Cloudinary only: when it is disabled or misconfigured, uploads fail instead of
    /// being written to the local filesystem.
    /// </summary>
    public interface IMediaStorageService
    {
        /// <summary>True when Cloudinary is enabled and fully configured.</summary>
        bool IsAvailable { get; }

        /// <summary>
        /// Uploads one validated image. <paramref name="extension"/> must be one of
        /// .png/.jpg/.gif/.webp and must come from the verified file signature, never
        /// from a client-supplied filename.
        /// </summary>
        Task<MediaUploadResult> UploadAsync(
            Stream content,
            string extension,
            MediaKind kind,
            CancellationToken cancellationToken = default);

        /// <summary>
        /// Deletes an asset only when the URL is verifiably owned by this application
        /// (our Cloudinary cloud, our folder and a server-generated public ID).
        /// External or foreign URLs are ignored. Returns true when the asset is gone.
        /// </summary>
        Task<bool> DeleteIfApplicationOwnedAsync(string? url, CancellationToken cancellationToken = default);
    }
}
