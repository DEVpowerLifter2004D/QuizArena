using Microsoft.AspNetCore.Http;

namespace QuizArena.Services
{
    /// <summary>
    /// Shared image validation for avatar and question/option uploads. The extension
    /// comes from the file signature (magic bytes), never from the client-supplied
    /// filename or content type.
    /// </summary>
    public static class ImageUploadReader
    {
        public const int HeaderLength = 12;

        public static async Task<string?> DetectExtensionAsync(
            IFormFile file,
            CancellationToken cancellationToken = default)
        {
            if (file is null) return null;

            var header = new byte[HeaderLength];
            var read = 0;

            await using var stream = file.OpenReadStream();
            while (read < header.Length)
            {
                var chunk = await stream.ReadAsync(
                    header.AsMemory(read, header.Length - read),
                    cancellationToken);
                if (chunk == 0) break;
                read += chunk;
            }

            if (read < HeaderLength) return null;

            if (header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47)
                return ".png";
            if (header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
                return ".jpg";
            if (header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x38)
                return ".gif";
            if (header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
                && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
                return ".webp";

            return null;
        }
    }
}
