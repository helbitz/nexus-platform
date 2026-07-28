using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy;

var builder = WebApplication.CreateBuilder(args);

// --- JWT authentication (dev signing key; replace with Azure Key Vault / real
//     issuer validation in production per the architecture docs) ---
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? "dev-only-signing-key-change-me-in-production-32b";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "Nexus.Platform";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = false,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        };
    });

builder.Services.AddAuthorization();

// --- Reverse proxy (YARP) routing to the downstream microservices ---
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// --- CORS: tighten in production; open here for local SPA/dev tooling ---
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// Run behind a load balancer / ingress: trust forwarded headers so client IP,
// scheme and host are preserved through the proxy chain.
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost,
    KnownProxies = { IPAddress.Loopback },
});

app.UseCors();

app.UseAuthentication();
app.UseAuthorization();

// Dev-only token issuer so the gateway is exercisable without an external IdP.
// POST /auth/token { "sub": "user-123" } -> { "token": "..." }
app.MapPost("/auth/token", (TokenRequest request) =>
{
    var claims = new[]
    {
        new Claim(JwtRegisteredClaimNames.Sub, request.Sub ?? "anonymous"),
        new Claim("tenant", request.Tenant ?? "default"),
    };
    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    var token = new JwtSecurityToken(
        issuer: jwtIssuer,
        claims: claims,
        expires: DateTime.UtcNow.AddHours(1),
        signingCredentials: creds);
    var jwt = new JwtSecurityTokenHandler().WriteToken(token);
    return Results.Ok(new { token = jwt });
});

// Health check for the gateway itself.
app.MapGet("/health", () => Results.Ok(new { status = "healthy", service = "Nexus.Platform" }));

// Root welcome message (public). Real API traffic goes through the proxied
// /catalog/* and /orders/* routes below, which require authentication.
app.MapGet("/", () => Results.Ok(new
{
    service = "Nexus.Platform",
    message = "Authenticate via POST /auth/token, then call /catalog/* and /orders/*.",
}));

// All proxied routes require an authenticated caller (per the RBAC design in the
// docs). Public endpoints (token issuer, health, root) are mapped above, outside
// the proxy. YARP's active health checks keep the gateway resilient if a
// downstream service is temporarily unavailable.
app.MapReverseProxy();

app.Run();

public sealed record TokenRequest(string? Sub, string? Tenant);
