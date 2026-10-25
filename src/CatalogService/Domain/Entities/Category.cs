using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Taxonomy node grouping products for navigation and merchandising.</summary>
public sealed class Category : BaseEntity<long>
{
    private readonly List<Category> _children = [];

    public string Name { get; set; } = default!;
    public string Slug { get; set; } = default!;
    public string? Description { get; set; }
    public long? ParentId { get; set; }
    public IReadOnlyCollection<Category> Children => _children.AsReadOnly();

    private Category() { }

    public static Category Create(string tenantId, string name, string? slug = null, long? parentId = null, string? description = null)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Category name is required.", nameof(name));

        return new Category
        {
            Id = 0,
            TenantId = tenantId,
            Name = name,
            Slug = slug ?? GenerateSlug(name),
            ParentId = parentId,
            Description = description,
        };
    }

    public void Update(string? name, string? slug, string? description, long? parentId)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Category name is required.", nameof(name));

        Name = name;
        Slug = string.IsNullOrWhiteSpace(slug) ? GenerateSlug(name) : slug;
        Description = description;
        ParentId = parentId;
        UpdatedAt = DateTime.UtcNow;
    }

    private static string GenerateSlug(string input) =>
        string.Join("-", input.ToLowerInvariant()
            .Split([' ', '-', '_'], StringSplitOptions.RemoveEmptyEntries)
            .Select(s => new string(s.Where(char.IsLetterOrDigit).ToArray()))
            .Where(s => s.Length > 0));
}
