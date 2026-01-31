    using Microsoft.AspNetCore.Authentication;
    using Microsoft.AspNetCore.Mvc;
    using QuizArena.Interfaces;
    using QuizArena.Models;
    using System.Security.Claims;
    using Microsoft.IdentityModel.Tokens;
    using System.IdentityModel.Tokens.Jwt;
    using System.Text;
    using Microsoft.AspNetCore.Authentication.Facebook;
    using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.Cookies;

    namespace QuizArena.Controllers
    {
        [ApiController]
        [Route("api/auth")]
        public class AuthController : ControllerBase
        {
            private readonly IUserService _userService;
            private readonly IUserRepository _userRepository; // ← CÓ RỒI
            private readonly IConfiguration _configuration;

            public AuthController(IUserService userService, IUserRepository userRepository, IConfiguration configuration)
            {
                _userService = userService;
                _userRepository = userRepository; // ← GÁN ĐÚNG
                _configuration = configuration;
            }

            // Login Google
            [HttpGet("google")]
            public IActionResult GoogleLogin()
            {
                var redirectUrl = Url.Action(nameof(GoogleCallback), "Auth", null, Request.Scheme);
                var properties = new AuthenticationProperties { RedirectUri = redirectUrl };
                return Challenge(properties, GoogleDefaults.AuthenticationScheme);
            }

            // Login Facebook
            [HttpGet("facebook")]
            public IActionResult FacebookLogin()
            {
                var redirectUrl = Url.Action(nameof(FacebookCallback), "Auth", null, Request.Scheme);
                var properties = new AuthenticationProperties { RedirectUri = redirectUrl };
                return Challenge(properties, FacebookDefaults.AuthenticationScheme);
            }

            // Callback Google
            [HttpGet("google/callback")]
            public async Task<IActionResult> GoogleCallback()
            {
            var authenticateResult = await HttpContext.AuthenticateAsync(
                CookieAuthenticationDefaults.AuthenticationScheme
            );
            if (!authenticateResult.Succeeded)
                    return BadRequest(new { message = "Google login failed", details = authenticateResult.Failure?.Message });

                var email = authenticateResult.Principal.FindFirst(ClaimTypes.Email)?.Value;
                var name = authenticateResult.Principal.FindFirst(ClaimTypes.Name)?.Value ?? authenticateResult.Principal.FindFirst(ClaimTypes.GivenName)?.Value;

                return await ProcessExternalLogin(email, name, "Google");
            }

            // Callback Facebook
            [HttpGet("facebook/callback")]
            public async Task<IActionResult> FacebookCallback()
            {
            var authenticateResult = await HttpContext.AuthenticateAsync(
                CookieAuthenticationDefaults.AuthenticationScheme
            );
            if (!authenticateResult.Succeeded)
                    return BadRequest(new { message = "Facebook login failed", details = authenticateResult.Failure?.Message });

                var email = authenticateResult.Principal.FindFirst(ClaimTypes.Email)?.Value;
                var name = authenticateResult.Principal.FindFirst(ClaimTypes.Name)?.Value;

                return await ProcessExternalLogin(email, name, "Facebook");
            }

            private async Task<IActionResult> ProcessExternalLogin(string? email, string? name, string provider)
            {
                if (string.IsNullOrEmpty(email))
                    return BadRequest("Email not provided by provider");

            var user = await _userRepository.GetByEmailAsync(email);

            if (user == null)
            {
                user = new User
                {
                    Username = name ?? email.Split('@')[0] + "_" + provider.ToLower(),
                    Email = email,
                    PasswordHash = $"external_{provider}_{Guid.NewGuid():N}"
                };
                await _userRepository.AddAsync(user);
            }


            // Tạo JWT token
            var token = GenerateJwtToken(user);
            await HttpContext.SignOutAsync(
    CookieAuthenticationDefaults.AuthenticationScheme
);

            // Redirect về frontend với token
            var frontendUrl = _configuration["FrontendUrl"] ?? "http://localhost:5173";
                return Redirect($"{frontendUrl}/auth-callback?token={token}&provider={provider}");
            }

            private string GenerateJwtToken(User user)
            {
                var claims = new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Email, user.Email)
                };

                var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
                var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

                var token = new JwtSecurityToken(
                    issuer: _configuration["Jwt:Issuer"],
                    audience: _configuration["Jwt:Audience"],
                    claims: claims,
                    expires: DateTime.UtcNow.AddDays(7),
                    signingCredentials: creds);

                return new JwtSecurityTokenHandler().WriteToken(token);
            }
        }
    }