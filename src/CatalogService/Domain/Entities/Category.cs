using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Taxonomy node grouping products for navigation and merchandising.</summary>
public sealed class Category : BaseEntity<long>
{
    private readonly List<Category> _children = [];

    public string Name { get; init; } = default!;
    public string Slug { get; set; } = default!;
    public long? ParentId { get; init; }
    public IReadOnlyCollection<Category> Children => _children.AsReadOnly();

    private Category() { }

    public static Category Create(string tenantId, string name, string? slug = null, long? parentId = null)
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
        };
    }

    private static string GenerateSlug(string input) =>
        string.Join("-", input.ToLowerInvariant()
            .Split([' ', '-', '_'], StringSplitOptions.RemoveEmptyEntries)
            .Select(s => new string(s.Where(char.IsLetterOrDigit).ToArray()))
            .Where(s => s.Length > 0));
}
