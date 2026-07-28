using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Merchandising collection (e.g. "Summer Sale", "New Arrivals").</summary>
public sealed class Collection : BaseEntity<long>
{
    public string Name { get; init; } = default!;
    public string Slug { get; set; } = default!;
    public string? Description { get; set; }

    private Collection() { }

    public static Collection Create(string tenantId, string name, string? slug = null, string? description = null)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Collection name is required.", nameof(name));

        return new Collection
        {
            Id = 0,
            TenantId = tenantId,
            Name = name,
            Slug = slug ?? string.Join("-", name.ToLowerInvariant()
                .Split([' ', '-', '_'], StringSplitOptions.RemoveEmptyEntries)
                .Select(s => new string(s.Where(char.IsLetterOrDigit).ToArray()))
                .Where(s => s.Length > 0)),
            Description = description,
        };
    }
}
