using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Manufacturer / brand owning a set of products.</summary>
public sealed class Brand : BaseEntity<long>
{
    public string Name { get; init; } = default!;
    public string Slug { get; set; } = default!;

    private Brand() { }

    public static Brand Create(string tenantId, string name, string? slug = null)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Brand name is required.", nameof(name));

        return new Brand
        {
            Id = 0,
            TenantId = tenantId,
            Name = name,
            Slug = slug ?? string.Join("-", name.ToLowerInvariant()
                .Split([' ', '-', '_'], StringSplitOptions.RemoveEmptyEntries)
                .Select(s => new string(s.Where(char.IsLetterOrDigit).ToArray()))
                .Where(s => s.Length > 0)),
        };
    }
}
