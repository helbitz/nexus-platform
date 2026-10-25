using Nexus.Kernel;
using Nexus.Catalog.Domain.Enums;
using Nexus.Catalog.Domain.Events;
using Nexus.Catalog.Domain.ValueObjects;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>
/// Aggregate root for products listed in the catalog. Owns variants and metadata records.
/// </summary>
public sealed class Product : BaseEntity<long>, IAggregateRoot<ProductCreatedEvent>
{
    private readonly List<VariantValueObject> _variants = [];

    public string Name { get; set; } = default!;
    public string Slug { get; set; } = default!;
    public Money Price { get; set; } = new(0m, "USD");

    /// <summary>Optional top-level SKU for products sold without variants.</summary>
    public string? Sku { get; set; }

    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public ProductStatus Status { get; set; } = ProductStatus.Draft;

    public long? CategoryId { get; set; }
    public long? BrandId { get; set; }

    // Navigation properties (read-side convenience for querying; mutations go
    // through the scalar foreign-key ids above).
    public Category? Category { get; set; }
    public Brand? Brand { get; set; }

    public IReadOnlyCollection<VariantValueObject> Variants => _variants.AsReadOnly();

    // EF Core constructor
    private Product() { }

    public static Product Create(
        string tenantId,
        string name,
        string? slug,
        Money price,
        string? sku = null,
        string? description = null,
        ProductStatus status = ProductStatus.Draft,
        long? categoryId = null,
        long? brandId = null,
        string? imageUrl = null)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Product name is required.", nameof(name));

        price.Validate();

        var product = new Product
        {
            Id = 0, // Will be assigned by the database on insert
            TenantId = tenantId,
            Name = name,
            Slug = slug ?? GenerateSlugFromName(name),
            Price = price,
            Sku = sku,
            Description = description,
            Status = status,
            CategoryId = categoryId,
            BrandId = brandId,
            ImageUrl = imageUrl,
        };

        // ProductId is intentionally not set here: it is stamped with the real
        // database-generated id by SaveChangesWithEventsAsync before dispatch.
        product.AddDomainEvent(new ProductCreatedEvent { Name = name });
        return product;
    }

    /// <summary>Applies a full update of the product's mutable fields.</summary>
    public void Update(
        string? name,
        string? slug,
        Money price,
        string? sku,
        string? description,
        ProductStatus status,
        long? categoryId,
        long? brandId,
        string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Product name is required.", nameof(name));

        price.Validate();

        Name = name;
        Slug = string.IsNullOrWhiteSpace(slug) ? GenerateSlugFromName(name) : slug;
        Price = price;
        Sku = sku;
        Description = description;
        Status = status;
        CategoryId = categoryId;
        BrandId = brandId;
        ImageUrl = imageUrl;
        UpdatedAt = DateTime.UtcNow;
    }

    public void AddVariant(string tenantId, VariantValueObject variant)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        variant.Validate();
        _variants.Add(variant);
        AddDomainEvent(new ProductVariantAdded(Id, tenantId));
    }

    /// <summary>Queues the deletion event (search-index cleanup) before the row is removed.</summary>
    public void MarkDeleted() => AddDomainEvent(new ProductDeletedEvent(Id));

    private static string GenerateSlugFromName(string inputName)
    {
        return string.Join("-", inputName.ToLowerInvariant().Split([' ', '-', '_', '\t'], StringSplitOptions.RemoveEmptyEntries));
    }
}
