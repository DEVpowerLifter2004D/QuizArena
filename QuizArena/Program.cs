using FluentValidation.AspNetCore;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Primitives;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using QuizArena.Data;
using QuizArena.Hubs;
using QuizArena.Interfaces;
using QuizArena.Mappers;
using QuizArena.Repositories;
using QuizArena.Services;
using Serilog;
using System.Text;
using System.Text.Json; // ← THÊM DÒNG NÀY (để dùng JsonNamingPolicy)

namespace QuizArena
{
    public class Program
    {
        public static void Main(string[] args)
        {
            try
            {
                var builder = WebApplication.CreateBuilder(args);
                // Configure Serilog
                Log.Logger = new LoggerConfiguration()
                    .MinimumLevel.Information()
                    .WriteTo.Console()
                    .WriteTo.File("logs/log-{Date}.txt", rollingInterval: RollingInterval.Day)
                    .CreateLogger();
                builder.Host.UseSerilog();
                // Add services to the container
                builder.Services.AddControllers()
                    .AddFluentValidation(config =>
                    {
                        config.RegisterValidatorsFromAssemblyContaining<Program>();
                    })
                    .AddJsonOptions(options => // ← THÊM PHẦN NÀY (camelCase global)
                    {
                        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
                        options.JsonSerializerOptions.DictionaryKeyPolicy = JsonNamingPolicy.CamelCase;
                        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
                    });
                builder.Services.AddEndpointsApiExplorer();


                builder.Services.AddSwaggerGen(c =>
                {
                    c.SwaggerDoc("v1", new OpenApiInfo { Title = "QuizArena API", Version = "v1" });
                    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                    {
                        Name = "Authorization",
                        Type = SecuritySchemeType.Http,
                        Scheme = "Bearer",
                        BearerFormat = "JWT",
                        In = ParameterLocation.Header,
                        Description = "Enter ONLY your token below. Example: abc123..."
                    });
                    c.AddSecurityRequirement(new OpenApiSecurityRequirement
                    {
                        {
                            new OpenApiSecurityScheme
                            {
                                Reference = new OpenApiReference
                                {
                                    Type = ReferenceType.SecurityScheme,
                                    Id = "Bearer"
                                }
                            },
                            Array.Empty<string>()
                        }
                    });
                });
                builder.Services.AddHttpContextAccessor();
                builder.Services.AddDbContext<AppDbContext>(options =>
                    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
                // Fix oauth state missing/invalid - BẮT BUỘC PHẢI CÓ
                builder.Services.AddDataProtection()
                    .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(AppContext.BaseDirectory, "keys")))
                    .SetApplicationName("QuizArena")
                    .SetDefaultKeyLifetime(TimeSpan.FromDays(90)); // optional, nhưng tốt
                builder.Services.AddAuthentication(options =>
                {
                    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                    options.DefaultSignInScheme = CookieAuthenticationDefaults.AuthenticationScheme; // 🔥 QUAN TRỌNG
                    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                })
                .AddCookie(options =>
                {
                    options.Cookie.Name = "QuizArena.AuthCookie";
                    options.Cookie.HttpOnly = true;
                    options.Cookie.SecurePolicy = CookieSecurePolicy.Always; // 🔥 BẮT BUỘC
                    options.Cookie.SameSite = SameSiteMode.None; // 🔥 BẮT BUỘC
                    options.ExpireTimeSpan = TimeSpan.FromDays(7);
                })
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidateLifetime = true,
                        ValidateIssuerSigningKey = true,
                        ValidIssuer = builder.Configuration["Jwt:Issuer"],
                        ValidAudience = builder.Configuration["Jwt:Audience"],
                        IssuerSigningKey = new SymmetricSecurityKey(
                            Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!))
                    };

                    options.Events = new JwtBearerEvents
                    {
                        OnMessageReceived = context =>
                        {
                            // Precedence: explicit Bearer header (frontend REST),
                            // then auth cookie (browser), then SignalR query token.
                            // The frontend keeps its JWT in localStorage and sends
                            // Authorization: Bearer, which must win over a stale
                            // cookie from a different account.
                            var authorization = context.Request.Headers.Authorization.ToString();
                            string? token = null;
                            if (!string.IsNullOrEmpty(authorization)
                                && authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                            {
                                token = authorization["Bearer ".Length..].Trim();
                            }

                            if (string.IsNullOrEmpty(token))
                            {
                                token = context.Request.Cookies["QuizArena.AuthToken"];
                            }

                            if (string.IsNullOrEmpty(token))
                            {
                                // Hub transports cannot set an Authorization header, so the
                                // token may arrive in the query string — but only for hub
                                // endpoints, never for ordinary API routes.
                                var path = context.HttpContext.Request.Path;
                                var isHubEndpoint = path.StartsWithSegments("/hubs")
                                    || path.StartsWithSegments("/gamehub")
                                    || path.StartsWithSegments("/quickmatchhub");
                                if (isHubEndpoint)
                                {
                                    token = context.Request.Query["access_token"];
                                }
                            }

                            if (!string.IsNullOrEmpty(token))
                            {
                                context.Token = token;
                            }
                            return Task.CompletedTask;
                        }
                    };

                })
                .AddGoogle(options =>
                {
                    options.ClientId = builder.Configuration["Authentication:Google:ClientId"]!;
                    options.ClientSecret = builder.Configuration["Authentication:Google:ClientSecret"]!;
                    options.CallbackPath = "/signin-google"; // ✅ CHUẨN
                })
                .AddFacebook(options =>
                {
                    options.AppId = builder.Configuration["Authentication:Facebook:AppId"]!;
                    options.AppSecret = builder.Configuration["Authentication:Facebook:AppSecret"]!;
                    options.CallbackPath = "/api/auth/facebook/callback";
                });
                builder.Services.AddScoped<IUserRepository, UserRepository>();
                builder.Services.AddScoped<IUserService, UserService>();
                builder.Services.AddAutoMapper(typeof(UserProfile), typeof(SrsProfile), typeof(MisconceptionProfile));
                builder.Services.AddScoped<IEmailService, EmailService>();
                // Register repositories
                builder.Services.AddScoped<IQuestionRepository, QuestionRepository>();
                builder.Services.AddScoped<ICategoryRepository, CategoryRepository>();
                // Register services
                builder.Services.AddScoped<IQuestionService, QuestionService>();
                builder.Services.AddScoped<ICategoryService, CategoryService>();

                builder.Services.AddScoped<IRoomRepository, RoomRepository>();
                builder.Services.AddScoped<IActiveRoomGuard, ActiveRoomGuard>();
                builder.Services.AddScoped<IRoomService, RoomService>();

                // Room gameplay: server-authoritative singleton state machine.
                // Scoped repositories are resolved through IServiceScopeFactory.
                builder.Services.AddSingleton(TimeProvider.System);
                builder.Services.AddScoped<IRoomMatchRepository, RoomMatchRepository>();
                builder.Services.AddSingleton<IRoomGameService, RoomGameService>();
                builder.Services.AddHostedService<RoomMatchRecoveryService>();
                builder.Services.AddScoped<IQuizSetRepository, QuizSetRepository>();
                builder.Services.AddScoped<IQuizSetService, QuizSetService>();
                builder.Services.AddSignalR();
                // Phase 6.2: authenticated learning notifications (Daily Review due count).
                // The tracker and publisher are singletons because they serve every hub connection;
                // the monitor only checks users with an open connection, every 8 seconds.
                builder.Services.AddSingleton<LearningNotificationTracker>();
                builder.Services.AddSingleton<LearningNotificationPublisher>();
                builder.Services.AddHostedService<DueReviewNotificationMonitor>();
                builder.Services.AddSingleton<IQuickMatchService, QuickMatchService>();
                builder.Services.AddScoped<IAiBattleService, AiBattleService>();
                builder.Services.AddHttpClient("AiBattle",
                    client => client.Timeout = TimeSpan.FromMinutes(10));

                builder.Services.AddScoped<IPlayerAnswerRepository, PlayerAnswerRepository>();
                builder.Services.AddScoped<IStudySessionService, StudySessionService>();
                builder.Services.AddScoped<IAnalyticsService, AnalyticsService>();
                // Phase 2B: knowledge taxonomy + deterministic mastery foundation.
                builder.Services.AddScoped<ITaxonomyRepository, TaxonomyRepository>();
                builder.Services.AddScoped<ITaxonomyService, TaxonomyService>();
                builder.Services.AddScoped<IMasteryRepository, MasteryRepository>();
                builder.Services.AddScoped<IUserConceptMasteryService>(provider =>
                    new UserConceptMasteryService(provider.GetRequiredService<IMasteryRepository>()));
                // Phase 2C: stateless deterministic recommendation (reads only).
                builder.Services.AddScoped<IRecommendationService, RecommendationService>();
                // SRS Review API (Phase 3): repository, service, stateless SM-2 scheduler.
                builder.Services.AddScoped<ISrsRepository, SrsRepository>();
                builder.Services.AddScoped<ISrsService, SrsService>();
                builder.Services.AddScoped<IQuizReviewService, QuizReviewService>();
                builder.Services.AddScoped<IMisconceptionRepository, MisconceptionRepository>();
                builder.Services.AddScoped<IMisconceptionService, MisconceptionService>();
                builder.Services.AddScoped<IMisconceptionDiagnosisService, MisconceptionDiagnosisService>();

                // Uploaded media storage: Cloudinary is the exclusive provider for
                // avatars, question images and answer-option images. There is no local
                // filesystem fallback; a disabled or unconfigured account rejects uploads.
                builder.Services.AddSingleton(CloudinaryOptions.FromConfiguration(builder.Configuration));
                builder.Services.AddSingleton<IMediaStorageService, CloudinaryMediaStorageService>();
                // CORS Configuration
                builder.Services.AddCors(options =>
                {
                    options.AddPolicy(name: "AllowViteFrontend",
                        policy =>
                        {
                            policy.WithOrigins(
                                    "http://localhost:5173",
                                    "https://localhost:5173",
                                    "http://127.0.0.1:5173",
                                    "https://127.0.0.1:5173")
                                   .AllowAnyHeader()
                                  .AllowAnyMethod()
                                  .AllowCredentials(); // Bắt buộc nếu dùng JWT Bearer token trong header
                        });
                });
                var app = builder.Build();
                // Configure the HTTP request pipeline
                if (app.Environment.IsDevelopment())
                {
                    app.UseSwagger();
                    app.UseSwaggerUI();
                }
                if (!app.Environment.IsDevelopment())
                {
                    app.UseHttpsRedirection();
                }


app.Use(async (context, next) =>
{
    var sw = System.Diagnostics.Stopwatch.StartNew();
    await next(context); // Chuyển request đi tiếp vào các middleware bên trong
    sw.Stop();
    Log.Information("[Pipeline] {Method} {Path} -> {StatusCode} trong {Elapsed}ms",
        context.Request.Method, context.Request.Path, context.Response.StatusCode, sw.ElapsedMilliseconds);
});   // loggging đo thời gian xử lý request

                app.UseWebSockets(); // ← Bắt buộc để WebSockets hoạt động


                // Static application assets (logos, mascots, favicons). Uploaded images are
                // stored in Cloudinary only; nothing is served from wwwroot/uploads.
                app.UseStaticFiles();

                app.UseCors("AllowViteFrontend");
                app.UseCookiePolicy(new CookiePolicyOptions
                {
                    MinimumSameSitePolicy = SameSiteMode.None,
                    Secure = CookieSecurePolicy.Always
                });
                app.UseAuthentication(); // Thêm nếu dùng JWT
                app.UseAuthorization();
                app.MapHub<GameHub>("/gamehub");
                app.MapHub<QuickMatchHub>("/quickmatchhub");
                app.MapHub<LearningNotificationHub>("/hubs/learning-notifications");
                app.MapControllers();
                app.Run();
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString()); // 🔥 THÊM DÒNG NÀY
                Log.Error(ex, "Application startup failed");
                throw;
            }
        }
    }
}
