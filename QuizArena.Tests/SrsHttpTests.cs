using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using FluentValidation.AspNetCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using QuizArena.Controllers;
using QuizArena.DTOs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Repositories;
using QuizArena.Services;

namespace QuizArena.Tests;

public class SrsHttpTests
{
    [Fact]
    public async Task AllSrsRoutes_UseJwtIdentity_ValidateRequests_AndQuizFinishUsesTheSamePipeline()
    {
        using var context = TestHelpers.CreateInMemoryContext(); await MisconceptionTests.SeedAsync(context);
        var user = context.Users.Single().Id; var q = context.Questions.First().Id;
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("srs-http-tests-only-signing-key-123456789"));
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Testing" });
        builder.Logging.ClearProviders(); builder.WebHost.ConfigureKestrel(o => o.Listen(IPAddress.Loopback, 0));
        builder.Services.AddSingleton(context);
        builder.Services.AddScoped<ISrsRepository, SrsRepository>(); builder.Services.AddScoped<ISrsService, SrsService>();
        builder.Services.AddScoped<IQuizReviewService, QuizReviewService>();
        builder.Services.AddScoped<IMasteryRepository, MasteryRepository>();
        builder.Services.AddScoped<IUserConceptMasteryService>(p => new UserConceptMasteryService(p.GetRequiredService<IMasteryRepository>()));
        builder.Services.AddScoped<IStudySessionService, StudySessionService>();
        builder.Services.AddScoped<IMisconceptionRepository, MisconceptionRepository>();
        builder.Services.AddScoped<IMisconceptionDiagnosisService, MisconceptionDiagnosisService>();
        builder.Services.AddAutoMapper(typeof(SrsProfile), typeof(MisconceptionProfile));
#pragma warning disable CS0618
        builder.Services.AddControllers().AddApplicationPart(typeof(SrsController).Assembly)
            .AddFluentValidation(o => o.RegisterValidatorsFromAssemblyContaining<QuizArena.Program>());
#pragma warning restore CS0618
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o => o.TokenValidationParameters = new()
        {
            ValidateIssuer = false, ValidateAudience = false, ValidateLifetime = true,
            IssuerSigningKey = key, ValidateIssuerSigningKey = true,
        });
        builder.Services.AddAuthorization();
        await using var app = builder.Build(); app.UseAuthentication(); app.UseAuthorization(); app.MapControllers(); await app.StartAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single()) };
        var routes = new[] { "/api/srs/due", $"/api/srs/state/{q}", "/api/srs/history", "/api/srs/statistics" };
        foreach (var route in routes) Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(route)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/srs/review", new SubmitSrsReviewRequest { QuestionId = q, Rating = "GOOD" })).StatusCode);
        string Token(int owner) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
            claims: new[] { new Claim(ClaimTypes.NameIdentifier, owner.ToString()) }, expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256)));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(user));
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/srs/review", new { questionId = q, rating = "INVALID" })).StatusCode);
        client.DefaultRequestHeaders.Add("Idempotency-Key", "http-key");
        var first = await client.PostAsJsonAsync("/api/srs/review", new { questionId = q, rating = "good" }); Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var original = await first.Content.ReadAsStringAsync();
        var replay = await client.PostAsJsonAsync("/api/srs/review", new { questionId = q, rating = "GOOD" });
        Assert.Equal(original, await replay.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync("/api/srs/review", new { questionId = q, rating = "AGAIN" })).StatusCode);
        client.DefaultRequestHeaders.Remove("Idempotency-Key"); client.DefaultRequestHeaders.Add("Idempotency-Key", new string('x', 201));
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/srs/review", new { questionId = q, rating = "GOOD" })).StatusCode);
        client.DefaultRequestHeaders.Remove("Idempotency-Key");
        foreach (var route in routes) Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(route)).StatusCode);
        foreach (var route in new[] { "/api/srs/due?page=0", "/api/srs/due?page=2147483647&pageSize=100", "/api/srs/history?pageSize=101",
            "/api/srs/history?rating=unknown", "/api/srs/history?fromDate=2026-12-14T00:00:00Z&toDate=2026-12-13T00:00:00Z", "/api/srs/state/0" })
            Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync(route)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/srs/history?fromDate=2026-12-13T00:00:00Z")).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(user + 99));
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/srs/state/{q}?userId={user}")).StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<GetReviewHistoryResponse>($"/api/srs/history?userId={user}"))!.Items);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(user));
        var request = HardeningTests.Request(Guid.NewGuid(), (q, 1, false));
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/study-sessions/finish", request)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/study-sessions/finish", request)).StatusCode);
        Assert.Equal(2, context.LearningEvents.Count()); Assert.Equal(1, context.StudyAnswers.Count());
        Assert.Equal(0, context.UserReviewStates.Single().RepetitionCount); Assert.Equal(2, context.UserConceptMasteries.Single().SeenCount);
        await app.StopAsync();
    }
}
