using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using QuizArena.Interfaces;
using QuizArena.Services;

namespace QuizArena.Tests;

/// <summary>
/// Cloudinary is the exclusive image provider: these tests pin the fail-closed
/// behaviour (disabled/misconfigured uploads never succeed and never touch the
/// filesystem) and the deletion ownership guard (external URLs are never deleted).
/// They do not perform network calls.
/// </summary>
public class MediaStorageTests
{
    private static CloudinaryMediaStorageService CreateService(CloudinaryOptions options) =>
        new(options, NullLogger<CloudinaryMediaStorageService>.Instance);

    private static CloudinaryOptions Configured(bool enabled = true) => new()
    {
        Enabled = enabled,
        CloudName = "demo-cloud",
        ApiKey = "demo-key",
        ApiSecret = "demo-secret",
    };

    [Fact]
    public async Task Upload_Fails_When_Media_Is_Disabled()
    {
        var service = CreateService(Configured(enabled: false));
        Assert.False(service.IsAvailable);

        var result = await service.UploadAsync(new MemoryStream(new byte[] { 1, 2, 3 }), ".png", MediaKind.Avatar);

        Assert.False(result.Succeeded);
        Assert.Null(result.Url);
        Assert.False(string.IsNullOrWhiteSpace(result.Error));
    }

    [Fact]
    public async Task Upload_Fails_When_Credentials_Are_Missing()
    {
        var options = new CloudinaryOptions { Enabled = true, CloudName = string.Empty, ApiKey = "k", ApiSecret = "s" };
        var service = CreateService(options);
        Assert.False(service.IsAvailable);

        var result = await service.UploadAsync(new MemoryStream(new byte[] { 1 }), ".png", MediaKind.Question);

        Assert.False(result.Succeeded);
        Assert.Null(result.Url);
    }

    [Fact]
    public async Task Upload_Rejects_Unvalidated_Extension()
    {
        var service = CreateService(Configured());
        Assert.True(service.IsAvailable);

        var result = await service.UploadAsync(new MemoryStream(new byte[] { 1 }), ".exe", MediaKind.AnswerOption);

        Assert.False(result.Succeeded);
        Assert.Null(result.Url);
    }

    [Theory]
    [InlineData("https://example.com/image.png")]
    [InlineData("https://res.cloudinary.com/another-cloud/image/upload/v1/quizarena/avatars/0123456789abcdef0123456789abcdef.png")]
    [InlineData("https://res.cloudinary.com/demo-cloud/image/upload/v1/quizarena/avatars/user-file.png")]
    [InlineData("https://res.cloudinary.com/demo-cloud/image/upload/v1/other/0123456789abcdef0123456789abcdef.png")]
    [InlineData("/uploads/avatars/legacy.png")]
    [InlineData("")]
    public async Task Delete_Refuses_Assets_It_Cannot_Prove_It_Owns(string url)
    {
        var service = CreateService(Configured());

        Assert.False(await service.DeleteIfApplicationOwnedAsync(url));
    }

    [Fact]
    public void Options_Read_The_Owners_Existing_Keys_And_Fail_Closed()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MEDIA_ENABLED"] = "false",
                ["CLOUDINARY_CLOUD_NAME"] = "demo-cloud",
                ["CLOUDINARY_API_KEY"] = "demo-key",
                ["CLOUDINARY_API_SECRET"] = "demo-secret",
            })
            .Build();

        var disabled = CloudinaryOptions.FromConfiguration(config);
        Assert.True(disabled.IsConfigured);
        Assert.False(disabled.CanUpload);

        var missingSecret = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MEDIA_ENABLED"] = "true",
                ["CLOUDINARY_CLOUD_NAME"] = "demo-cloud",
                ["CLOUDINARY_API_KEY"] = "demo-key",
            })
            .Build();

        Assert.False(CloudinaryOptions.FromConfiguration(missingSecret).CanUpload);
    }
}
