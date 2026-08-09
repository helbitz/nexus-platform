using Microsoft.EntityFrameworkCore;
using MediatR;
using Nexus.Catalog.Application.Dtos;
using Nexus.Catalog.Application.Handlers;
using Nexus.Catalog.Application.Search;
using Nexus.Catalog.Domain.Entities;
using Nexus.Catalog.Domain.ValueObjects;
using Nexus.Catalog.Infrastructure.Data;
using Nexus.Catalog.Infrastructure.Messaging;
using Nexus.Catalog.Infrastructure.Search;
using Nexus.Kernel;
using Elastic.Clients.Elasticsearch;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;
using Serilog;
using Microsoft.Extensions.Diagnostics.HealthChecks;

var builder = WebApplication.CreateSlimBuilder(args);

// Bind to all interfaces (0.0.0.0) so the container port is reachable from
// outside the container. CreateSlimBuilder otherwise honours the aspnet base
// image's HTTP_PORTS env and binds to loopback only.
builder.WebHost.UseUrls("http://0.0.0.0:5001");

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

// --- Search (Elasticsearch adapter) ---
var elasticsearchUri = builder.Configuration["Elasticsearch:Uri"] ?? "http://localhost:9200";
builder.Services.AddSingleton(_ => new ElasticsearchClient(new ElasticsearchClientSettings(new Uri(elasticsearchUri))));
builder.Services.AddSingleton<ElasticsearchProductIndexer>();

// --- Domain event dispatch (MediatR pipeline) ---
builder.Services.AddMediatR(cfg =>
    cfg.RegisterServicesFromAssembly(typeof(ProductCreatedEventHandler).Assembly));
builder.Services.AddScoped<IDomainEventDispatcher, MediatRDomainEventDispatcher>();

// --- Resolve a tenant for this request. In a real multi-tenant deployment this
//     would come from a JWT claim / subdomain / header. For local dev we read it
//     from configuration (or a default) so the pipeline is exercised end-to-end. ---
string GetTenantId() =>
    builder.Configuration["TenantId"] ?? Environment.GetEnvironmentVariable("NEXUS_TENANT_ID") ?? "default";

// --- API documentation ---
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// --- Health checks (liveness/readiness for orchestrators & monitoring) ---
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ApplicationDbContext>("catalog-db")
    .AddCheck<ElasticsearchHealthCheck>("elasticsearch");

// --- OpenTelemetry (traces + metrics; export via OTLP to a collector) ---
var otlpEndpoint = builder.Configuration["OpenTelemetry:OtlpEndpoint"]
    ?? Environment.GetEnvironmentVariable("OTEL_EXPORTER_OTLP_ENDPOINT")
    ?? "http://localhost:4317";
builder.Services.AddOpenTelemetry()
    .WithTracing(tracing => tracing
        .AddSource("Nexus.Catalog")
        .AddAspNetCoreInstrumentation()
        .AddOtlpExporter(o => o.Endpoint = new Uri(otlpEndpoint)))
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddOtlpExporter(o => o.Endpoint = new Uri(otlpEndpoint)));

// --- Minimal API endpoints ---
var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI();

// Liveness/readiness probe for the catalog service.
app.MapHealthChecks("/health");

app.MapGet("/", () => Results.Ok("Catalog Service Running"));

// GET /products — list all products for the tenant
app.MapGet("/products", async (ApplicationDbContext ctx, IMediator mediator) =>
{
    var tenantId = GetTenantId();
    var products = await ctx.Products
        .Where(p => p.TenantId == tenantId)
        .Select(p => new ProductSummary(
            p.Id,
            p.Name,
            p.Price.Amount,
            p.Price.CurrencyCode))
        .ToListAsync();

    return Results.Ok(products);
});

// GET /products/{id} — get single product
app.MapGet("/products/{id:long}", async (ApplicationDbContext ctx, long id) =>
{
    var product = await ctx.Products.FindAsync(id);
    if (product is null)
        return Results.NotFound();

    return Results.Ok(new ProductSummary(
        product.Id,
        product.Name,
        product.Price.Amount,
        product.Price.CurrencyCode));
});

// GET /products/search?q=term — search products via the Elasticsearch adapter
app.MapGet("/products/search", async (ElasticsearchProductIndexer indexer, string q) =>
{
    var results = await indexer.SearchAsync(q, GetTenantId());
    return Results.Ok(results);
});

// POST /products — create a new product
app.MapPost("/products", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, string name, string? slug, decimal price, string currency = "USD") =>
{
    var tenantId = GetTenantId();
    var money = new Money(price, currency);
    var product = Product.Create(tenantId, name, slug, money);

    ctx.Products.Add(product);
    await ctx.SaveChangesWithEventsAsync(dispatcher);

    return Results.Created($"/products/{product.Id}",
        new ProductSummary(product.Id, product.Name, price, currency));
});

// POST /products/{id}/variants — add a variant to an existing product
app.MapPost("/products/{id:long}/variants", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, long id, string name, string attributeName, string attributeValue, string sku) =>
{
    var tenantId = GetTenantId();
    var product = await ctx.Products.FindAsync(id);
    if (product is null)
        return Results.NotFound();

    var variant = new VariantValueObject(name, attributeName, attributeValue, new Sku(sku));
    product.AddVariant(tenantId, variant);
    await ctx.SaveChangesWithEventsAsync(dispatcher);

    return Results.Ok(new ProductSummary(product.Id, product.Name, product.Price.Amount, product.Price.CurrencyCode));
});

// POST /categories — create a category
app.MapPost("/categories", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, string name, string? slug = null, long? parentId = null) =>
{
    var category = Category.Create(GetTenantId(), name, slug, parentId);
    ctx.Categories.Add(category);
    await ctx.SaveChangesWithEventsAsync(dispatcher);
    return Results.Created($"/categories/{category.Id}", new { category.Id, category.Name, category.Slug });
});

// POST /brands — create a brand
app.MapPost("/brands", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, string name, string? slug = null) =>
{
    var brand = Brand.Create(GetTenantId(), name, slug);
    ctx.Brands.Add(brand);
    await ctx.SaveChangesWithEventsAsync(dispatcher);
    return Results.Created($"/brands/{brand.Id}", new { brand.Id, brand.Name, brand.Slug });
});

// POST /collections — create a merchandising collection
app.MapPost("/collections", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, string name, string? slug = null, string? description = null) =>
{
    var collection = Collection.Create(GetTenantId(), name, slug, description);
    ctx.Collections.Add(collection);
    await ctx.SaveChangesWithEventsAsync(dispatcher);
    return Results.Created($"/collections/{collection.Id}", new { collection.Id, collection.Name, collection.Slug });
});

// POST /attributes — create a definable attribute
app.MapPost("/attributes", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher, string name) =>
{
    var attribute = ProductAttribute.Create(GetTenantId(), name);
    ctx.Attributes.Add(attribute);
    await ctx.SaveChangesWithEventsAsync(dispatcher);
    return Results.Created($"/attributes/{attribute.Id}", new { attribute.Id, attribute.Name });
});

// Ensure the schema exists on startup (dev convenience).
// NOTE: For production, generate real EF Core migrations with `dotnet ef migrations add`
// and call Database.MigrateAsync() instead. That requires the .NET SDK / EF tooling.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreatedAsync();
}

app.Run();
