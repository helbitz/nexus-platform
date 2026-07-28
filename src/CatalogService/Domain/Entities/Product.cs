using Nexus.Kernel;
using Nexus.Catalog.Domain.Events;
using Nexus.Catalog.Domain.ValueObjects;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>
/// Aggregate root for products listed in the catalog. Owns variants and metadata records.
/// </summary>
public sealed class Product : BaseEntity<long>, IAggregateRoot<ProductCreatedEvent>
{
    private readonly List<VariantValueObject> _variants = [];

    public string Name { get; init; } = default!;
    public string Slug { get; set; } = default!;
    public Money Price { get; set; } = new(0m, "USD");

    public IReadOnlyCollection<VariantValueObject> Variants => _variants.AsReadOnly();

    // EF Core constructor
    private Product() { }

    public static Product Create(string tenantId, string name, string? slug, Money price)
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
        };

        product.AddDomainEvent(new ProductCreatedEvent(product.Id, name));
        return product;
    }

    public void AddVariant(string tenantId, VariantValueObject variant)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        variant.Validate();
        _variants.Add(variant);
        AddDomainEvent(new ProductVariantAdded(Id, tenantId));
    }

    private static string GenerateSlugFromName(string inputName)
    {
        return string.Join("-", inputName.ToLowerInvariant().Split([' ', '-', '_', '\t'], StringSplitOptions.RemoveEmptyEntries));
    }
}
