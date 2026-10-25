using Microsoft.EntityFrameworkCore;
using MediatR;
using Nexus.Kernel;
using Nexus.Order.Application.Dtos;
using Nexus.Order.Domain.Entities;
using Nexus.Order.Domain.Enums;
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

builder.Services.AddProblemDetails();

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

// --- Tenant resolution ---
// The authenticated gateway forwards the caller's tenant via X-Tenant-Id; the
// tenant is never taken from a request body/query parameter anymore.
static string ResolveTenantId(HttpRequest request, IConfiguration configuration) =>
    request.Headers["X-Tenant-Id"].FirstOrDefault() is { Length: > 0 } headerTenant
        ? headerTenant
        : configuration["TenantId"] ?? Environment.GetEnvironmentVariable("NEXUS_TENANT_ID") ?? "default";

// --- Minimal API endpoints ---
var app = builder.Build();

// Swagger is a dev tool; disable it when running in the containerised default
// (Production) environment.
if (!app.Environment.IsProduction())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Liveness/readiness probe for the order service.
app.MapHealthChecks("/health");

app.MapGet("/", () => Results.Ok("Order Service Running"));

// ----------------------------------------------------------------- mapping

static OrderSummaryDto ToSummary(Nexus.Order.Domain.Entities.Order o) => new(
    o.Id,
    o.Customer.Value,
    o.TotalAmount.Amount,
    o.TotalAmount.CurrencyCode,
    o.ShippingAddress?.City,
    o.SelectedPaymentMethod.ToString(),
    o.SelectedPaymentMethod.ToString(),
    o.Status.ToString().ToLowerInvariant(),
    o.CreatedAt,
    o.LineItems
        .Select(li => new OrderLineItemSummaryDto(li.ProductId.Value, new SkuValueDto(li.ItemSku.Value), li.Quantity))
        .ToList());

static OrderDetailDto ToDetail(Nexus.Order.Domain.Entities.Order o) => new(
    o.Id,
    o.Customer.Value,
    o.TotalAmount.Amount,
    o.TotalAmount.CurrencyCode,
    o.Status.ToString().ToLowerInvariant(),
    o.SelectedPaymentMethod.ToString(),
    new AddressDto(o.ShippingAddress.Street, o.ShippingAddress.City, o.ShippingAddress.State, o.ShippingAddress.PostalCode, o.ShippingAddress.Country),
    o.LineItems
        .Select(li => new OrderLineItemViewDto(
            li.ProductId.Value,
            new SkuValueDto(li.ItemSku.Value),
            li.ItemSku.Value,
            li.ItemSku.Value,
            li.Quantity,
            li.UnitPrice,
            li.CurrencyCode,
            li.Subtotal()))
        .ToList(),
    o.CreatedAt,
    o.UpdatedAt);

// ------------------------------------------------------------------ orders

// GET /orders — list orders for the tenant. Supports ?status= and ?limit=.
app.MapGet("/orders", async (ApplicationDbContext ctx, HttpRequest request, string? status, int? limit) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var query = ctx.Orders.Where(o => o.TenantId == tenantId);

    if (Enum.TryParse<OrderStatus>(status, ignoreCase: true, out var statusFilter))
        query = query.Where(o => o.Status == statusFilter);

    var orders = await query
        .OrderByDescending(o => o.CreatedAt)
        .ToListAsync();

    if (limit is > 0)
        orders = orders.Take(limit.Value).ToList();

    return Results.Ok(orders.Select(ToSummary));
});

// GET /orders/{id} — full order detail
app.MapGet("/orders/{id:guid}", async (ApplicationDbContext ctx, HttpRequest request, Guid id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var order = await ctx.Orders.FirstOrDefaultAsync(o => o.Id == id && o.TenantId == tenantId);
    return order is null ? Results.NotFound() : Results.Ok(ToDetail(order));
});

// POST /orders — create an order (single flat JSON body matching the UI form)
app.MapPost("/orders", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, CreateOrderRequest input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);

    if (input.Items is null || input.Items.Count == 0)
        return Results.BadRequest(new { message = "An order requires at least one line item." });

    if (!PaymentMethod.TryParse<PaymentMethod>(input.PaymentMethod, ignoreCase: true, out var method))
        return Results.BadRequest(new { message = $"Unknown payment method '{input.PaymentMethod}'." });

    // A single order cannot mix currencies; the request currency (or USD) is
    // the norm and every line item must agree with it.
    var orderCurrency = string.IsNullOrWhiteSpace(input.Currency) ? "USD" : input.Currency.Trim().ToUpperInvariant();
    var mismatched = input.Items.FirstOrDefault(i =>
        !string.IsNullOrWhiteSpace(i.Currency) &&
        !string.Equals(i.Currency.Trim(), orderCurrency, StringComparison.OrdinalIgnoreCase));

    if (mismatched is not null)
        return Results.BadRequest(new { message = $"All line items must use the order currency '{orderCurrency}'." });

    var createResult = Nexus.Order.Domain.Entities.Order.Create(
        tenantId,
        new CustomerId(input.CustomerId),
        new Address(input.Street, input.City, input.State, input.PostalCode, input.Country),
        method,
        orderCurrency);

    if (createResult.IsFailure)
        return Results.BadRequest(new { message = createResult.Error });

    var order = createResult.Value!;
    foreach (var item in input.Items)
    {
        try
        {
            order.AddLineItem(new OrderLineItem(
                new ProductId(item.ProductId),
                new Sku(item.Sku),
                item.Quantity,
                item.UnitPrice,
                orderCurrency));
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
        {
            return Results.BadRequest(new { message = ex.Message });
        }
    }

    ctx.Orders.Add(order);
    await ctx.SaveChangesWithEventsAsync(dispatcher);

    return Results.Created($"/orders/{order.Id}", ToSummary(order));
});

// PUT /orders/{id}/status — Kanban drag-and-drop status transitions
app.MapPut("/orders/{id:guid}/status", async (ApplicationDbContext ctx, HttpRequest request, Guid id, UpdateOrderStatusRequest input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var order = await ctx.Orders.FirstOrDefaultAsync(o => o.Id == id && o.TenantId == tenantId);
    if (order is null)
        return Results.NotFound();

    if (!Enum.TryParse<OrderStatus>(input.Status, ignoreCase: true, out var newStatus))
        return Results.BadRequest(new { message = $"Unknown order status '{input.Status}'." });

    order.ChangeStatus(newStatus);
    await ctx.SaveChangesAsync();
    return Results.Ok(new { id = order.Id, status = order.Status.ToString().ToLowerInvariant() });
});

// --------------------------------------------------------------- analytics

// GET /analytics/dashboard — order-derived metrics. totalProducts is filled in
// by the gateway from the catalog service; conversionRate stays 0 until a real
// analytics pipeline (sessions/visits) exists.
app.MapGet("/analytics/dashboard", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var orders = await ctx.Orders.Where(o => o.TenantId == tenantId).ToListAsync();

    // Orders can legitimately be created in different currencies; aggregate
    // against the dominant currency (largest revenue share) for now. A dedicated
    // analytics service will normalise this properly.
    var currency = orders
        .GroupBy(o => o.TotalAmount.CurrencyCode)
        .Select(g => new { Currency = g.Key, Revenue = g.Sum(o => o.TotalAmount.Amount) })
        .OrderByDescending(g => g.Revenue)
        .Select(g => g.Currency)
        .FirstOrDefault() ?? "USD";

    var inCurrency = orders.Where(o => o.TotalAmount.CurrencyCode == currency).ToList();
    var totalOrders = inCurrency.Count;
    var totalRevenue = inCurrency.Sum(o => o.TotalAmount.Amount);

    var trend = new List<RevenueMetricDto>();
    for (var i = 6; i >= 0; i--)
    {
        var day = DateTime.UtcNow.Date.AddDays(-i);
        var dayOrders = inCurrency.Where(o => o.CreatedAt.Date == day).ToList();
        var dayRevenue = dayOrders.Sum(o => o.TotalAmount.Amount);
        trend.Add(new RevenueMetricDto(
            day.ToString("MM-dd"),
            dayRevenue,
            dayOrders.Count,
            dayOrders.Count > 0 ? Math.Round(dayRevenue / dayOrders.Count, 2) : 0m));
    }

    var topProducts = inCurrency
        .SelectMany(o => o.LineItems.Select(li => (Order: o, Item: li)))
        .GroupBy(x => x.Item.ItemSku.Value)
        .Select(g => new ProductPerformanceDto(
            g.First().Item.ProductId.Value,
            g.Key,
            g.Sum(x => x.Item.Subtotal()),
            g.Sum(x => x.Item.Quantity),
            g.Select(x => x.Order.Id).Distinct().Count()))
        .OrderByDescending(p => p.Revenue)
        .Take(10)
        .ToList();

    var statusDistribution = inCurrency
        .GroupBy(o => o.Status.ToString().ToLowerInvariant())
        .Select(g => new OrderStatusDistributionDto(
            g.Key,
            g.Count(),
            totalOrders > 0 ? Math.Round(g.Count() * 100m / totalOrders, 1) : 0m))
        .ToList();

    var recent = orders
        .OrderByDescending(o => o.CreatedAt)
        .Take(5)
        .Select(ToSummary)
        .ToList();

    return Results.Ok(new DashboardMetricsDto(
        totalRevenue,
        totalOrders,
        0, // totalProducts — merged in by the gateway from the catalog service
        inCurrency.Select(o => o.Customer.Value).Distinct().Count(),
        0m, // conversionRate — placeholder until an analytics pipeline exists
        trend,
        topProducts,
        statusDistribution,
        recent));
});

// Ensure the schema exists on startup (dev convenience).
// NOTE: For production, generate real EF Core migrations with `dotnet ef migrations add`
// and call Database.MigrateAsync() instead. That requires the .NET SDK / EF tooling.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreatedAsync();
}

app.Run();
