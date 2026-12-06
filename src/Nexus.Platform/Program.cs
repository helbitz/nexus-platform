using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy;

var builder = WebApplication.CreateBuilder(args);

// Bind to all interfaces (0.0.0.0) so the container port is reachable from
// outside the container. CreateSlimBuilder otherwise honours the aspnet base
// image's HTTP_PORTS env and binds to loopback only.
builder.WebHost.UseUrls("http://0.0.0.0:5000");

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

// HttpClient for gateway-composed endpoints (analytics aggregation).
builder.Services.AddHttpClient("gateway-services");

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

// --- Forward the authenticated caller's claims as headers ---------------
// YARP 2.2 configuration transforms cannot evaluate claims (the supported
// RequestHeader transform only takes a literal Set/Values value), so the
// claim->header mapping documented in docs/05-api-contract.md is applied here
// before the proxy copies the incoming request headers to the downstream
// services. Services scope all data by X-Tenant-Id and never trust client input.
app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated == true)
    {
        var tenant = context.User.FindFirst("tenant")?.Value;
        var userId = context.User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (!string.IsNullOrEmpty(tenant))
            context.Request.Headers["X-Tenant-Id"] = tenant;
        if (!string.IsNullOrEmpty(userId))
            context.Request.Headers["X-User-Id"] = userId;
    }

    await next();
});

// --- Serve the Angular SPA (built into wwwroot) when present ---
// The SPA talks to the gateway itself (same origin), so the browser never needs
// to know about the downstream microservices. API routes (/auth/*, /catalog/*,
// /orders/*) are handled by the endpoints/proxy below; everything else falls
// back to index.html for client-side routing.
var wwwroot = Path.Combine(app.Environment.ContentRootPath, "wwwroot");
if (Directory.Exists(wwwroot))
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}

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

// GET /analytics/dashboard — cross-service aggregate composed by the gateway:
// order-derived metrics (from the order service) enriched with the catalog's
// product count. The caller's bearer token and tenant are forwarded downstream.
var ordersAddress = (builder.Configuration["ReverseProxy:Clusters:orders-cluster:Destinations:orders:Address"] ?? "http://127.0.0.1:5002").TrimEnd('/');
var catalogAddress = (builder.Configuration["ReverseProxy:Clusters:catalog-cluster:Destinations:catalog:Address"] ?? "http://127.0.0.1:5001").TrimEnd('/');

static void AttachServiceHeaders(HttpRequestMessage request, HttpContext http, string? tenant)
{
    var auth = http.Request.Headers.Authorization.FirstOrDefault();
    if (!string.IsNullOrEmpty(auth))
        request.Headers.TryAddWithoutValidation("Authorization", auth);
    if (!string.IsNullOrEmpty(tenant))
        request.Headers.TryAddWithoutValidation("X-Tenant-Id", tenant);
}

app.MapGet("/analytics/dashboard", async (IHttpClientFactory httpClientFactory, HttpContext http, CancellationToken cancellationToken) =>
{
    var client = httpClientFactory.CreateClient("gateway-services");
    client.Timeout = TimeSpan.FromSeconds(10);

    var tenant = http.User.FindFirst("tenant")?.Value;

    JsonNode? metrics = null;
    try
    {
        using var metricsRequest = new HttpRequestMessage(HttpMethod.Get, $"{ordersAddress}/analytics/dashboard");
        AttachServiceHeaders(metricsRequest, http, tenant);
        var metricsResponse = await client.SendAsync(metricsRequest, cancellationToken);
        if (metricsResponse.IsSuccessStatusCode)
            metrics = JsonNode.Parse(await metricsResponse.Content.ReadAsStringAsync(cancellationToken));
    }
    catch (HttpRequestException)
    {
        // Order service unavailable — fall through to a 502 below.
    }

    if (metrics is null)
        return Results.Problem("Order service is unavailable for analytics.", statusCode: StatusCodes.Status502BadGateway);

    var totalProducts = 0;
    try
    {
        using var countRequest = new HttpRequestMessage(HttpMethod.Get, $"{catalogAddress}/products/count");
        AttachServiceHeaders(countRequest, http, tenant);
        var countResponse = await client.SendAsync(countRequest, cancellationToken);
        if (countResponse.IsSuccessStatusCode)
        {
            using var doc = JsonDocument.Parse(await countResponse.Content.ReadAsStringAsync(cancellationToken));
            totalProducts = doc.RootElement.GetProperty("count").GetInt32();
        }
    }
    catch (HttpRequestException)
    {
        // Catalog unavailable — keep the order-derived metrics.
    }

    metrics["totalProducts"] = totalProducts;
    return Results.Ok(metrics);
}).RequireAuthorization();

// The Angular SPA (served from wwwroot) now owns the site root "/". The SPA
// fallback MapGet below returns index.html for all non-API GETs, so no explicit
// root endpoint is needed here.

// All proxied routes require an authenticated caller (per the RBAC design in the
// docs). Public endpoints (token issuer, health, root) are mapped above, outside
// the proxy. YARP's active health checks keep the gateway resilient if a
// downstream service is temporarily unavailable.
// The tenant/user claims are forwarded to the services as X-Tenant-Id / X-User-Id
// headers (see the SetFromClaim transforms in appsettings.json).
app.MapReverseProxy().RequireAuthorization();

// --- SPA fallback ---
// Any GET that isn't a known API route and isn't a static file gets index.html
// so the Angular router can handle client-side navigation. Real files under
// wwwroot (js/css/ico/etc.) are served directly; everything else gets index.html.
// API prefixes (/catalog, /orders, /analytics, /auth, /health) are excluded so
// they keep flowing to the proxy/endpoints above.
if (Directory.Exists(wwwroot))
{
    var contentTypeProvider = new FileExtensionContentTypeProvider();
    app.MapGet("{*path:regex(^(?!catalog|orders|analytics|auth|health).*$)}", async (HttpContext ctx) =>
    {
        if (ctx.Request.Method != HttpMethods.Get)
            return;

        // Serve a concrete static asset if it exists on disk.
        var requested = ctx.Request.Path.Value?.TrimStart('/') ?? string.Empty;
        var assetPath = Path.Combine(wwwroot, requested.Replace('/', Path.DirectorySeparatorChar));
        if (!string.IsNullOrEmpty(requested) && File.Exists(assetPath))
        {
            if (!contentTypeProvider.TryGetContentType(assetPath, out var ct))
                ct = "application/octet-stream";
            ctx.Response.ContentType = ct;
            await ctx.Response.SendFileAsync(assetPath);
            return;
        }

        // Otherwise hand the route to the SPA shell.
        var index = Path.Combine(wwwroot, "index.html");
        if (File.Exists(index))
        {
            ctx.Response.ContentType = "text/html; charset=utf-8";
            await ctx.Response.SendFileAsync(index);
        }
    });
}

app.Run();

public sealed record TokenRequest(string? Sub, string? Tenant);
