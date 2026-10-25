using Microsoft.EntityFrameworkCore;
using MediatR;
using Npgsql;
using Nexus.Catalog.Application.Dtos;
using Nexus.Catalog.Application.Handlers;
using Nexus.Catalog.Application.Search;
using Nexus.Catalog.Domain.Entities;
using Nexus.Catalog.Domain.Enums;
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

builder.Services.AddProblemDetails();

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

// --- Tenant resolution ---
// In a multi-tenant deployment the gateway authenticates the caller and forwards
// the tenant from the JWT claim via the X-Tenant-Id header. Local/dev fallbacks
// keep the pipeline exercisable when the service is hit directly.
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

// Liveness/readiness probe for the catalog service.
app.MapHealthChecks("/health");

app.MapGet("/", () => Results.Ok("Catalog Service Running"));

// ---------------------------------------------------------------- products

// Maps a DbUpdateException to an HTTP result with a useful message.
static IResult MapDbFailure(DbUpdateException ex) => ex.InnerException switch
{
    PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } =>
        Results.Conflict(new { message = "Another record already uses the same name/slug in this tenant." }),
    PostgresException { SqlState: PostgresErrorCodes.ForeignKeyViolation } =>
        Results.BadRequest(new { message = "The referenced category or brand does not exist in this tenant." }),
    _ => Results.Problem("Database update failed."),
};

ProductDto ToDto(Product p) => new(
    p.Id,
    p.Name,
    p.Slug,
    p.Sku,
    new PriceDto(p.Price.Amount, p.Price.CurrencyCode),
    p.CategoryId,
    p.Category?.Name,
    p.BrandId,
    p.Brand?.Name,
    p.Description,
    p.Status.ToString().ToLowerInvariant(),
    p.ImageUrl,
    p.CreatedAt,
    p.UpdatedAt);

// GET /products — list/filter products for the tenant.
// Supports the admin grid's query keys: search, name, sku, category, brand,
// status, sort (name|price|created), page, pageSize.
app.MapGet("/products", async (ApplicationDbContext ctx, HttpRequest request,
    string? search, string? name, string? sku, string? category, string? brand, string? status,
    string? sort, int? page, int? pageSize) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var query = ctx.Products.Where(p => p.TenantId == tenantId);

    if (!string.IsNullOrWhiteSpace(search))
        query = query.Where(p => EF.Functions.ILike(p.Name, $"%{search}%"));
    if (!string.IsNullOrWhiteSpace(name))
        query = query.Where(p => EF.Functions.ILike(p.Name, $"%{name}%"));
    if (!string.IsNullOrWhiteSpace(sku))
        query = query.Where(p => p.Sku != null && EF.Functions.ILike(p.Sku, $"%{sku}%"));
    if (long.TryParse(category, out var categoryId))
        query = query.Where(p => p.CategoryId == categoryId);
    if (long.TryParse(brand, out var brandId))
        query = query.Where(p => p.BrandId == brandId);
    if (Enum.TryParse<ProductStatus>(status, ignoreCase: true, out var productStatus))
        query = query.Where(p => p.Status == productStatus);

    query = sort switch
    {
        "price" => query.OrderBy(p => p.Price.Amount),
        "created" => query.OrderByDescending(p => p.CreatedAt),
        _ => query.OrderBy(p => p.Name),
    };

    if (page is > 0 && pageSize is > 0)
        query = query.Skip((page.Value - 1) * pageSize.Value).Take(pageSize.Value);

    var products = await query.Include(p => p.Category).Include(p => p.Brand).ToListAsync();
    return Results.Ok(products.Select(ToDto));
});

// GET /products/count — lightweight counter for the gateway analytics aggregator.
app.MapGet("/products/count", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    return Results.Ok(new { count = await ctx.Products.CountAsync(p => p.TenantId == tenantId) });
});

// GET /products/{id} — get single product
app.MapGet("/products/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var product = await ctx.Products
        .Include(p => p.Category)
        .Include(p => p.Brand)
        .FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId);

    return product is null ? Results.NotFound() : Results.Ok(ToDto(product));
});

// GET /products/search?q=term — search products via the Elasticsearch adapter
app.MapGet("/products/search", async (ElasticsearchProductIndexer indexer, HttpRequest request, string q) =>
{
    var results = await indexer.SearchAsync(q, ResolveTenantId(request, app.Configuration));
    return Results.Ok(results);
});

// POST /products — create a new product (JSON body)
app.MapPost("/products", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, ProductInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    try
    {
        var status = ParseStatus(input.Status);
        var product = Product.Create(
            tenantId,
            input.Name,
            string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug,
            new Money(input.Price, input.Currency ?? "USD"),
            input.Sku,
            input.Description,
            status,
            input.CategoryId,
            input.BrandId,
            input.ImageUrl);

        ctx.Products.Add(product);
        try
        {
            await ctx.SaveChangesWithEventsAsync(dispatcher);
        }
        catch (DbUpdateException ex)
        {
            return MapDbFailure(ex);
        }

        return Results.Created($"/products/{product.Id}", ToDto(product));
    }
    catch (Exception ex) when (ex is ArgumentException or NotSupportedException or FormatException)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
});

// PUT /products/{id} — update a product (JSON body; unknown fields ignored)
app.MapPut("/products/{id:long}", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, long id, ProductInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var product = await ctx.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId);
    if (product is null)
        return Results.NotFound();

    try
    {
        product.Update(
            input.Name,
            string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug,
            new Money(input.Price, input.Currency ?? product.Price.CurrencyCode),
            input.Sku,
            input.Description,
            ParseStatus(input.Status, fallback: product.Status),
            input.CategoryId,
            input.BrandId,
            input.ImageUrl);

        try
        {
            await ctx.SaveChangesWithEventsAsync(dispatcher);
        }
        catch (DbUpdateException ex)
        {
            return MapDbFailure(ex);
        }

        await ctx.Entry(product).Reference(p => p.Category).LoadAsync();
        await ctx.Entry(product).Reference(p => p.Brand).LoadAsync();
        return Results.Ok(ToDto(product));
    }
    catch (Exception ex) when (ex is ArgumentException or NotSupportedException or FormatException)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
});

// DELETE /products/{id}
app.MapDelete("/products/{id:long}", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var product = await ctx.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId);
    if (product is null)
        return Results.NotFound();

    product.MarkDeleted();
    ctx.Products.Remove(product);
    await ctx.SaveChangesWithEventsAsync(dispatcher);
    return Results.NoContent();
});

// POST /products/{id}/variants — add a variant to an existing product
app.MapPost("/products/{id:long}/variants", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, long id, string name, string attributeName, string attributeValue, string sku) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var product = await ctx.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId);
    if (product is null)
        return Results.NotFound();

    try
    {
        var variant = new VariantValueObject(name, attributeName, attributeValue, new Sku(sku));
        product.AddVariant(tenantId, variant);
        await ctx.SaveChangesWithEventsAsync(dispatcher);
        return Results.Ok(ToDto(product));
    }
    catch (Exception ex) when (ex is ArgumentException or NotSupportedException or FormatException)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
});

// -------------------------------------------------------------- categories

// GET /categories — flat list; the UI builds the tree from parentId links.
app.MapGet("/categories", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var categories = await ctx.Categories.Where(c => c.TenantId == tenantId).ToListAsync();
    var counts = await ctx.Products
        .Where(p => p.TenantId == tenantId && p.CategoryId != null)
        .GroupBy(p => p.CategoryId!.Value)
        .Select(g => new { CategoryId = g.Key, Count = g.Count() })
        .ToDictionaryAsync(g => g.CategoryId, g => g.Count);

    return Results.Ok(categories
        .OrderBy(c => c.Name)
        .Select(c => new CategoryDto(c.Id, c.Name, c.Slug, c.Description, c.ParentId,
            counts.GetValueOrDefault(c.Id), c.CreatedAt)));
});

// POST /categories — create a category (JSON body)
app.MapPost("/categories", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, CategoryInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var category = Category.Create(tenantId, input.Name,
        string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.ParentId, input.Description);
    ctx.Categories.Add(category);
    try
    {
        await ctx.SaveChangesWithEventsAsync(dispatcher);
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Created($"/categories/{category.Id}",
        new CategoryDto(category.Id, category.Name, category.Slug, category.Description, category.ParentId, 0, category.CreatedAt));
});

// PUT /categories/{id} — update a category
app.MapPut("/categories/{id:long}", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, long id, CategoryInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var category = await ctx.Categories.FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId);
    if (category is null)
        return Results.NotFound();

    if (input.ParentId == id)
        return Results.BadRequest(new { message = "A category cannot be its own parent." });

    category.Update(input.Name, string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.Description, input.ParentId);
    try
    {
        await ctx.SaveChangesWithEventsAsync(dispatcher);
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Ok(new CategoryDto(category.Id, category.Name, category.Slug, category.Description, category.ParentId, 0, category.CreatedAt));
});

// DELETE /categories/{id}
app.MapDelete("/categories/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var category = await ctx.Categories.FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId);
    if (category is null)
        return Results.NotFound();

    if (await ctx.Categories.AnyAsync(c => c.ParentId == id))
        return Results.Conflict(new { message = "This category has subcategories. Move or delete them first." });

    // Products keep existing; their CategoryId is nulled by the FK (SetNull).
    ctx.Categories.Remove(category);
    await ctx.SaveChangesAsync();
    return Results.NoContent();
});

// ------------------------------------------------------------------ brands

// GET /brands — list brands with assigned-product counts.
app.MapGet("/brands", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var brands = await ctx.Brands.Where(b => b.TenantId == tenantId).ToListAsync();
    var counts = await ctx.Products
        .Where(p => p.TenantId == tenantId && p.BrandId != null)
        .GroupBy(p => p.BrandId!.Value)
        .Select(g => new { BrandId = g.Key, Count = g.Count() })
        .ToDictionaryAsync(g => g.BrandId, g => g.Count);

    return Results.Ok(brands
        .OrderBy(b => b.Name)
        .Select(b => new BrandDto(b.Id, b.Name, b.Slug, b.Logo, counts.GetValueOrDefault(b.Id), b.CreatedAt)));
});

// POST /brands — create a brand (JSON body)
app.MapPost("/brands", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, BrandInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var brand = Brand.Create(tenantId, input.Name, string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.Logo);
    ctx.Brands.Add(brand);
    try
    {
        await ctx.SaveChangesWithEventsAsync(dispatcher);
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Created($"/brands/{brand.Id}", new BrandDto(brand.Id, brand.Name, brand.Slug, brand.Logo, 0, brand.CreatedAt));
});

// PUT /brands/{id} — update a brand
app.MapPut("/brands/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id, BrandInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var brand = await ctx.Brands.FirstOrDefaultAsync(b => b.Id == id && b.TenantId == tenantId);
    if (brand is null)
        return Results.NotFound();

    brand.Update(input.Name, string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.Logo);
    try
    {
        await ctx.SaveChangesAsync();
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Ok(new BrandDto(brand.Id, brand.Name, brand.Slug, brand.Logo, 0, brand.CreatedAt));
});

// DELETE /brands/{id} — assigned products are unbranded (FK SetNull).
app.MapDelete("/brands/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var brand = await ctx.Brands.FirstOrDefaultAsync(b => b.Id == id && b.TenantId == tenantId);
    if (brand is null)
        return Results.NotFound();

    ctx.Brands.Remove(brand);
    await ctx.SaveChangesAsync();
    return Results.NoContent();
});

// ------------------------------------------------------------- collections

// GET /collections — collections including their curated products.
app.MapGet("/collections", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var collections = await ctx.Collections
        .Where(c => c.TenantId == tenantId)
        .Include(c => c.Products).ThenInclude(p => p.Category)
        .Include(c => c.Products).ThenInclude(p => p.Brand)
        .OrderBy(c => c.Name)
        .ToListAsync();

    return Results.Ok(collections.Select(c => new CollectionDto(
        c.Id, c.Name, c.Slug, c.Description,
        c.Products.Select(ToDto).ToList(),
        c.CreatedAt)));
});

// POST /collections — create a merchandising collection (JSON body)
app.MapPost("/collections", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, CollectionInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var collection = Collection.Create(tenantId, input.Name,
        string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.Description);

    if (input.ProductIds is { Count: > 0 })
    {
        var products = await ctx.Products
            .Where(p => p.TenantId == tenantId && input.ProductIds.Contains(p.Id))
            .ToListAsync();
        collection.SetProducts(products);
    }

    ctx.Collections.Add(collection);
    try
    {
        await ctx.SaveChangesWithEventsAsync(dispatcher);
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Created($"/collections/{collection.Id}", new CollectionDto(
        collection.Id, collection.Name, collection.Slug, collection.Description,
        collection.Products.Select(ToDto).ToList(), collection.CreatedAt));
});

// PUT /collections/{id} — update a collection (name, slug, description, products)
app.MapPut("/collections/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id, CollectionInput input) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var collection = await ctx.Collections
        .Include(c => c.Products)
        .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId);
    if (collection is null)
        return Results.NotFound();

    collection.Update(input.Name, string.IsNullOrWhiteSpace(input.Slug) ? null : input.Slug, input.Description);

    if (input.ProductIds is not null)
    {
        var products = await ctx.Products
            .Where(p => p.TenantId == tenantId && input.ProductIds.Contains(p.Id))
            .ToListAsync();
        collection.SetProducts(products);
    }

    try
    {
        await ctx.SaveChangesAsync();
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Ok(new CollectionDto(
        collection.Id, collection.Name, collection.Slug, collection.Description,
        collection.Products.Select(ToDto).ToList(), collection.CreatedAt));
});

// DELETE /collections/{id}
app.MapDelete("/collections/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var collection = await ctx.Collections.FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId);
    if (collection is null)
        return Results.NotFound();

    ctx.Collections.Remove(collection);
    await ctx.SaveChangesAsync();
    return Results.NoContent();
});

// -------------------------------------------------------------- attributes

// GET /attributes — list definable attributes.
app.MapGet("/attributes", async (ApplicationDbContext ctx, HttpRequest request) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var attributes = await ctx.Attributes
        .Where(a => a.TenantId == tenantId)
        .OrderBy(a => a.Name)
        .Select(a => new AttributeDto(a.Id, a.Name))
        .ToListAsync();
    return Results.Ok(attributes);
});

// POST /attributes — create a definable attribute (JSON body)
app.MapPost("/attributes", async (ApplicationDbContext ctx, IDomainEventDispatcher dispatcher,
    HttpRequest request, AttributeInput input) =>
{
    var attribute = ProductAttribute.Create(ResolveTenantId(request, app.Configuration), input.Name);
    ctx.Attributes.Add(attribute);
    try
    {
        await ctx.SaveChangesWithEventsAsync(dispatcher);
    }
    catch (DbUpdateException ex)
    {
        return MapDbFailure(ex);
    }

    return Results.Created($"/attributes/{attribute.Id}", new AttributeDto(attribute.Id, attribute.Name));
});

// DELETE /attributes/{id}
app.MapDelete("/attributes/{id:long}", async (ApplicationDbContext ctx, HttpRequest request, long id) =>
{
    var tenantId = ResolveTenantId(request, app.Configuration);
    var attribute = await ctx.Attributes.FirstOrDefaultAsync(a => a.Id == id && a.TenantId == tenantId);
    if (attribute is null)
        return Results.NotFound();

    ctx.Attributes.Remove(attribute);
    await ctx.SaveChangesAsync();
    return Results.NoContent();
});

// ---------------------------------------------------------------- helpers

static ProductStatus ParseStatus(string? value, ProductStatus fallback = ProductStatus.Draft) =>
    Enum.TryParse<ProductStatus>(value, ignoreCase: true, out var parsed) ? parsed : fallback;

// Ensure the schema exists on startup (dev convenience).
// NOTE: For production, generate real EF Core migrations with `dotnet ef migrations add`
// and call Database.MigrateAsync() instead. That requires the .NET SDK / EF tooling.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.EnsureCreatedAsync();
}

app.Run();
