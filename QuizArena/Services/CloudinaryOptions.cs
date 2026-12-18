using Microsoft.Extensions.Configuration;

namespace QuizArena.Services
{
    /// <summary>
    /// Cloudinary configuration read from the owner's existing flat keys:
    /// MEDIA_ENABLED, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
    /// The same keys can be overridden through environment variables or
    /// <c>dotnet user-secrets</c> without changing this code. Values are never logged.
    /// </summary>
    public sealed class CloudinaryOptions
    {
        public bool Enabled { get; init; }
        public string CloudName { get; init; } = string.Empty;
        public string ApiKey { get; init; } = string.Empty;
        public string ApiSecret { get; init; } = string.Empty;

        public bool IsConfigured =>
            !string.IsNullOrWhiteSpace(CloudName) &&
            !string.IsNullOrWhiteSpace(ApiKey) &&
            !string.IsNullOrWhiteSpace(ApiSecret);

        /// <summary>Cloudinary is the only provider, so disabled means "reject".</summary>
        public bool CanUpload => Enabled && IsConfigured;

        public static CloudinaryOptions FromConfiguration(IConfiguration configuration)
        {
            // MEDIA_ENABLED is the owner's existing switch. An explicit "false"
            // disables uploads; a missing value keeps the feature available because
            // Cloudinary is the exclusive provider and has no local fallback.
            var enabled = true;
            var raw = configuration["MEDIA_ENABLED"];
            if (!string.IsNullOrWhiteSpace(raw) && bool.TryParse(raw.Trim(), out var parsed))
            {
                enabled = parsed;
            }

            return new CloudinaryOptions
            {
                Enabled = enabled,
                CloudName = configuration["CLOUDINARY_CLOUD_NAME"]?.Trim() ?? string.Empty,
                ApiKey = configuration["CLOUDINARY_API_KEY"]?.Trim() ?? string.Empty,
                ApiSecret = configuration["CLOUDINARY_API_SECRET"]?.Trim() ?? string.Empty,
            };
        }
    }
}
