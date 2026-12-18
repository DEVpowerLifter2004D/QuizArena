using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using QuizArena.Data;
using QuizArena.Hubs;
using QuizArena.Services;

namespace QuizArena.Tests;

public class CapturedMessage
{
    public string Method { get; set; } = string.Empty;
    public object? Arg { get; set; }
}

public class SignalRCapture
{
    public List<CapturedMessage> Messages { get; } = new();
}

/// <summary>
/// Real implementation of IClientProxy that captures messages.
/// SendAsync is an extension method on IClientProxy, so Moq cannot mock it.
/// </summary>
public class CapturingClientProxy : IClientProxy
{
    private readonly SignalRCapture _capture;
    private readonly string? _userId;

    public CapturingClientProxy(SignalRCapture capture, string? userId = null)
    {
        _capture = capture;
        _userId = userId;
    }

    public Task SendCoreAsync(string method, object?[] args, CancellationToken cancellationToken = default)
    {
        lock (_capture.Messages)
        {
            _capture.Messages.Add(new CapturedMessage
            {
                Method = method,
                Arg = args.Length > 0 ? args[0] : null
            });
        }
        return Task.CompletedTask;
    }
}

public static class TestHelpers
{
    public static AppDbContext CreateInMemoryContext(string? dbName = null)
    {
        dbName ??= Guid.NewGuid().ToString();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;
        return new AppDbContext(options);
    }

    public static IServiceScopeFactory CreateScopeFactory(AppDbContext ctx)
    {
        var services = new ServiceCollection();
        services.AddSingleton(ctx);
        var provider = services.BuildServiceProvider();
        return provider.GetRequiredService<IServiceScopeFactory>();
    }

    public static IServiceScopeFactory CreateRoomScopeFactory(AppDbContext ctx)
    {
        var services = new ServiceCollection();
        services.AddSingleton(ctx);
        services.AddScoped<QuizArena.Interfaces.IRoomRepository, QuizArena.Interfaces.RoomRepository>();
        services.AddScoped<QuizArena.Interfaces.IRoomMatchRepository, QuizArena.Repositories.RoomMatchRepository>();
        services.AddScoped<QuizArena.Interfaces.IActiveRoomGuard, QuizArena.Repositories.ActiveRoomGuard>();
        var provider = services.BuildServiceProvider();
        return provider.GetRequiredService<IServiceScopeFactory>();
    }

    public static (Mock<IHubContext<GameHub>> hub, SignalRCapture capture) CreateMockGameHub()
    {
        var capture = new SignalRCapture();
        var hubContext = new Mock<IHubContext<GameHub>>();

        var clientProxy = new CapturingClientProxy(capture);

        var clients = new Mock<IHubClients>();
        clients.Setup(c => c.Group(It.IsAny<string>())).Returns(clientProxy);
        clients.Setup(c => c.User(It.IsAny<string>())).Returns(clientProxy);
        clients.Setup(c => c.All).Returns(clientProxy);
        hubContext.Setup(h => h.Clients).Returns(clients.Object);

        return (hubContext, capture);
    }

    public static (Mock<IHubContext<QuickMatchHub>> hub, SignalRCapture capture) CreateMockHub()
    {
        var capture = new SignalRCapture();
        var hubContext = new Mock<IHubContext<QuickMatchHub>>();

        var clientProxy = new CapturingClientProxy(capture);

        var clients = new Mock<IHubClients>();
        clients.Setup(c => c.User(It.IsAny<string>())).Returns(clientProxy);
        hubContext.Setup(h => h.Clients).Returns(clients.Object);

        return (hubContext, capture);
    }

    public static QuickMatchService CreateService(
        AppDbContext ctx,
        (Mock<IHubContext<QuickMatchHub>> hub, SignalRCapture capture)? mockHub = null)
    {
        var scopeFactory = CreateScopeFactory(ctx);
        var (hub, _) = mockHub ?? CreateMockHub();
        return new QuickMatchService(scopeFactory, hub.Object);
    }

    public static async Task<(QuickMatchService service, Guid matchId, SignalRCapture capture)>
        CreateMatch(int userIdA = 1, int userIdB = 2, int topicId = 1, int ratingA = 1000, int ratingB = 1010)
    {
        var ctx = CreateInMemoryContext();
        ctx.Users.AddRange(
            TestDataBuilders.CreateUser(userIdA, "PlayerA", ratingA),
            TestDataBuilders.CreateUser(userIdB, "PlayerB", ratingB));
        ctx.Categories.Add(TestDataBuilders.CreateCategory(topicId, "Science"));
        ctx.SaveChanges();
        TestDataBuilders.SeedStandardTestData(ctx, topicId);

        var mockHub = CreateMockHub();
        var service = CreateService(ctx, mockHub);

        await service.JoinQueueAsync(userIdA, topicId);
        await service.JoinQueueAsync(userIdB, topicId);
        await Task.Delay(2000);

        var matchId = mockHub.capture.Messages
            .Where(m => m.Method == "MatchFound")
            .Select(m => m.Arg?.GetType().GetProperty("MatchId")?.GetValue(m.Arg) as Guid?)
            .FirstOrDefault() ?? Guid.Empty;

        return (service, matchId, mockHub.capture);
    }

    public static async Task<QuizArena.DTOs.QuickMatchAnswerResultPayload?> SubmitCorrectAnswer(
        QuickMatchService service, int userId, Guid matchId, int questionIndex)
    {
        return await service.SubmitAnswerAsync(userId, matchId, questionIndex, "A", 15, 0);
    }

    public static async Task<QuizArena.DTOs.QuickMatchAnswerResultPayload?> SubmitWrongAnswer(
        QuickMatchService service, int userId, Guid matchId, int questionIndex)
    {
        return await service.SubmitAnswerAsync(userId, matchId, questionIndex, "B", 15, 0);
    }
}
