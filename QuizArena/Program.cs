using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.OpenApi.Models;
using QuizArena.Interfaces;
using QuizArena.Repositories;
using QuizArena.Services;
using QuizArena.Mappers;
using QuizArena.Data;
using FluentValidation.AspNetCore;
using Serilog;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using QuizArena.Hubs;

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
                builder.Services.AddControllers().AddFluentValidation(config =>
                {
                    config.RegisterValidatorsFromAssemblyContaining<Program>();
                });

                builder.Services.AddEndpointsApiExplorer();
                builder.Services.AddSwaggerGen(c =>
                {
                    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                    {
                        In = ParameterLocation.Header,
                        Description = "Please enter JWT with Bearer into field",
                        Name = "Authorization",
                        Type = SecuritySchemeType.ApiKey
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
                            new string[] { }
                        }
                    });
                });
                builder.Services.AddHttpContextAccessor();
                builder.Services.AddDbContext<AppDbContext>(options =>
                    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

                // Configure JWT Authentication
                builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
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
                                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]))
                        };
                    });
                builder.Services.AddScoped<IUserRepository, UserRepository>();
                builder.Services.AddScoped<IUserService, UserService>();
                builder.Services.AddAutoMapper(typeof(UserProfile));
                builder.Services.AddScoped<IEmailService, EmailService>();


                // Register repositories
                builder.Services.AddScoped<IQuestionRepository, QuestionRepository>();
                builder.Services.AddScoped<ICategoryRepository, CategoryRepository>();

                // Register services
                builder.Services.AddScoped<IQuestionService, QuestionService>();
                builder.Services.AddScoped<ICategoryService, CategoryService>();


                builder.Services.AddScoped<IRoomRepository, RoomRepository>();
                builder.Services.AddScoped<IRoomService, RoomService>();
                builder.Services.AddSignalR();


                builder.Services.AddScoped<IPlayerAnswerRepository, PlayerAnswerRepository>();
                // CORS Configuration
                builder.Services.AddCors(options =>
                {
                    options.AddPolicy(name: "AllowViteFrontend",
                        policy =>
                        {
                            policy.WithOrigins("http://localhost:5173")  // <-- Port frontend thật của Vite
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

                app.UseHttpsRedirection();
                app.UseCors("AllowViteFrontend");
                app.UseAuthentication(); // Thêm nếu dùng JWT
                app.UseAuthorization();
                app.MapHub<GameHub>("/gamehub");
                app.MapControllers();

                app.Run();
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Application startup failed");
                throw;
            }
        }
    }
}