using Microsoft.EntityFrameworkCore;
using MediatR;
using Nexus.Kernel;
using Nexus.Order.Domain.Entities;
using Nexus.Order.Domain.ValueObjects;
using Nexus.Order.Infrastructure.Data;
using Nexus.Order.Infrastructure.Messaging;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;
using Serilog;
using Microsoft.Extensions.Diagnostics.HealthChecks;

var builder = WebApplication.CreateSlimBuilder(args);

// Bind to all interfaces (0.0.0.0) so the container port is reachable from
// outside the container. CreateSlimBuilder otherwise honours the aspnet base
// image's HTTP_PORTS env and binds to loopback only.
builder.WebHost.UseUrls("http://0.0.0.0:5002");

// CreateSlimBuilder does not register the regex inline route constraint by
// default; Swashbuckle's Swagger middleware needs it to parse route templates.
builder.Services.Configure<RouteOptions>(options =>
    options.SetParameterPolicy<Microsoft.AspNetCore.Routing.Constraints.RegexInlineRouteConstraint>("regex"));

// --- Structured logging (Serilog) ---
builder.Host.UseSerilog((context, cfg) =>
    cfg.ReadFrom.Configuration(context.Configuration)
        .Enrich.FromLogContext()
        .WriteTo.Console());

// --- Database ---
// The password is sourced from the NEXUS_DB_PASSWORD environment variable (or
// User Secrets in dev) and never committed to source control. appsettings.json
// carries only the non-secret connection parts.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
var dbPassword = Environment.GetEnvironmentVariable("NEXUS_DB_PASSWORD");
if (!string.IsNullOrWhiteSpace(dbPassword))
    connectionString = connectionString?.Replace("__DB_PASSWORD__", dbPassword);

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(connectionString));

// --- Domain event dispatch (MediatR pipeline) ---
builder.Services.AddMediatR(cfg =>
    cfg.RegisterServicesFromAssembly(typeof(ApplicationDbContext).Assembly));
builder.Services.AddScoped<IDomainEventDispatcher, MediatRDomainEventDispatcher>();

// --- API documentation ---
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// --- Health checks (liveness/readiness for orchestrators & monitoring) ---
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ApplicationDbContext>("order-db");

// --- OpenTelemetry (traces + metrics; export via OTLP to a collector) ---
var otlpEndpoint = builder.Configuration["OpenTelemetry:OtlpEndpoint"]
    ?? Environment.GetEnvironmentVariable("OTEL_EXPORTER_OTLP_ENDPOINT")
    ?? "http://localhost:4317";
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing => tracing
        .AddSource("Nexus.Order")
        .AddAspNetCoreInstrumentation()
        .AddOtlpExporter(o => o.Endpoint = new Uri(otlpEndpoint)))
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddOtlpExporter(o => o.Endpoint = new Uri(otlpEndpoint)));

string GetTenantId() =>
    builder.Configuration["TenantId"] ?? Environment.GetEnvironmentVariable("NEXUS_TENANT_ID") ?? "default";

// --- Minimal API endpoints ---
var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();

// Liveness/readiness probe for the order service.
app.MapHealthChecks("/health");

app.MapGet("/", () => Results.Ok("Order Service Running"));

// GET /orders — list all orders for the tenant
app.MapGet("/orders", async (ApplicationDbContext ctx) =>
{
    var tenantId = GetTenantId();
    var orders = await ctx.Orders
        .Where(o => o.TenantId == tenantId)
        .ToListAsync();
    return Results.Ok(orders.Select(o => new
    {
        o.Id,
        CustomerId = o.Customer.Value,
        TotalAmount = o.TotalAmount.Amount,
        Currency = o.TotalAmount.CurrencyCode,
        ShippingCity = o.ShippingAddress.City,
        PaymentMethod = o.SelectedPaymentMethod,
    }));
});

// POST /orders — create a new order (the previously-unreachable write path)
app.MapPost("/orders", async (
    ApplicationDbContext ctx,
    IDomainEventDispatcher dispatcher,
    string tenantId,
    Guid customerId,
    string street,
    string city,
    string state,
    string postalCode,
    string country,
    string paymentMethod,
    List<OrderLineItemDto> items) =>
{
    var tenant = string.IsNullOrWhiteSpace(tenantId) ? GetTenantId() : tenantId;

    if (!Nexus.Order.Domain.Enums.PaymentMethod.TryParse< Nexus.Order.Domain.Enums.PaymentMethod>(paymentMethod, ignoreCase: true, out var method))
        return Results.BadRequest($"Unknown payment method '{paymentMethod}'.");

    var createResult = Order.Create(
        tenant,
        new CustomerId(customerId),
        new Address(street, city, state, postalCode, country),
        method);

    if (createResult.IsFailure)
        return Results.BadRequest(createResult.Error);

    var order = createResult.Value!;
    foreach (var item in items)
    {
        order.AddLineItem(new OrderLineItem(
            new ProductId(item.ProductId),
            new Sku(item.Sku),
            item.Quantity,
            item.UnitPrice));
    }

    ctx.Orders.Add(order);
    await ctx.SaveChangesWithEventsAsync(dispatcher);

    return Results.Created($"/orders/{order.Id}", new
    {
        order.Id,
        order.TotalAmount.Amount,
        Currency = order.TotalAmount.CurrencyCode,
    });
});

// Ensure the schema exists on startup (dev convenience).
// NOTE: For production, generate real EF Core migrations with `dotnet ef migrations add`
// and call Database.MigrateAsync() instead. That requires the .NET SDK / EF tooling.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreatedAsync();
}

app.Run();

/// <summary>Lightweight DTO for a single order line item in the create request body.</summary>
public sealed record OrderLineItemDto(long ProductId, string Sku, int Quantity, decimal UnitPrice);
