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
using Microsoft.EntityFrameworkCore;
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

/// <summary>HTTP pipeline checks using real JWT authentication, MVC binding and FluentValidation.</summary>
public class MisconceptionHttpTests
{
    [Fact]
    public async Task Api_AuthenticatesValidatesQueriesAndScopesEveryHistoryRouteToJwtOwner()
    {
        using var context = TestHelpers.CreateInMemoryContext();
        await MisconceptionTests.SeedAsync(context);
        await MisconceptionTests.ActivateAsync(context);
        var parent = await context.UserMisconceptions.SingleAsync();
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("misconception-http-tests-only-signing-key-12345"));
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Testing" });
        builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(x => x.Listen(IPAddress.Loopback, 0));
        builder.Services.AddSingleton(context);
        builder.Services.AddScoped<IMisconceptionRepository, MisconceptionRepository>();
        builder.Services.AddScoped<IMisconceptionService, MisconceptionService>();
        builder.Services.AddScoped<IMisconceptionDiagnosisService, MisconceptionDiagnosisService>();
        builder.Services.AddAutoMapper(typeof(MisconceptionProfile));
#pragma warning disable CS0618 // Match the application's existing FluentValidation registration.
        builder.Services.AddControllers().AddApplicationPart(typeof(MisconceptionsController).Assembly)
            .AddFluentValidation(x => x.RegisterValidatorsFromAssemblyContaining<QuizArena.Program>());
#pragma warning restore CS0618
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(x =>
        {
            x.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = false, ValidateAudience = false, ValidateLifetime = true,
                IssuerSigningKey = key, ValidateIssuerSigningKey = true,
            };
        });
        builder.Services.AddAuthorization();
        await using var app = builder.Build();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapControllers();
        await app.StartAsync();
        var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        using var client = new HttpClient { BaseAddress = new Uri(address) };
        var routes = new[] { "/api/misconceptions", $"/api/misconceptions/{parent.Id}",
            $"/api/misconceptions/{parent.Id}/evidence", $"/api/misconceptions/{parent.Id}/transitions" };
        foreach (var route in routes)
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(route)).StatusCode);

        string Token(int userId) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
            claims: new[] { new Claim(ClaimTypes.NameIdentifier, userId.ToString()) },
            expires: DateTime.UtcNow.AddMinutes(5), signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256)));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(parent.UserId));
        foreach (var route in routes)
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(route)).StatusCode);
        var page = await client.GetFromJsonAsync<PagedResult<MisconceptionEvidenceDto>>($"{routes[2]}?pageSize=1");
        Assert.Single(page!.Items);
        Assert.Equal(2, page.TotalCount);
        foreach (var route in new[] { routes[0] + "?page=0", routes[0] + "?pageSize=101", routes[0] + "?status=FAILED",
            routes[0] + "?conceptId=-1", routes[2] + "?type=AI", routes[2] + "?cycleId=-1", routes[3] + "?page=-1" })
            Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync(route)).StatusCode);

        // UserId in the query has no influence over the identity taken from the signed JWT.
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(parent.UserId + 1));
        foreach (var route in routes.Skip(1))
            Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(route + $"?userId={parent.UserId}")).StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<PagedResult<MisconceptionDto>>(routes[0] + $"?userId={parent.UserId}"))!.Items);
        await app.StopAsync();
    }
}
