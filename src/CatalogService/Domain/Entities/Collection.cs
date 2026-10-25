using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Merchandising collection (e.g. "Summer Sale", "New Arrivals").</summary>
public sealed class Collection : BaseEntity<long>
{
    private readonly List<Product> _products = [];

    public string Name { get; set; } = default!;
    public string Slug { get; set; } = default!;
    public string? Description { get; set; }

    /// <summary>Curated products in this collection (many-to-many with Product).</summary>
    public IReadOnlyCollection<Product> Products => _products.AsReadOnly();

    private Collection() { }

    public static Collection Create(string tenantId, string name, string? slug = null, string? description = null)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Collection name is required.", nameof(name));

        var collection = new Collection
        {
            Id = 0,
            TenantId = tenantId,
            Name = name,
            Slug = slug ?? GenerateSlug(name),
            Description = description,
        };

        return collection;
    }

    public void Update(string? name, string? slug, string? description)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Collection name is required.", nameof(name));

        Name = name;
        Slug = string.IsNullOrWhiteSpace(slug) ? GenerateSlug(name) : slug;
        Description = description;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>Replaces the curated product set (ids already validated to exist for the tenant).</summary>
    public void SetProducts(IEnumerable<Product> products)
    {
        _products.Clear();
        _products.AddRange(products);
        UpdatedAt = DateTime.UtcNow;
    }

    private static string GenerateSlug(string input) =>
        string.Join("-", input.ToLowerInvariant()
            .Split([' ', '-', '_'], StringSplitOptions.RemoveEmptyEntries)
            .Select(s => new string(s.Where(char.IsLetterOrDigit).ToArray()))
            .Where(s => s.Length > 0));
}
