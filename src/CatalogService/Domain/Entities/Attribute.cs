using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Entities;

/// <summary>Definable product attribute (e.g. "Color", "Size") used by variants.</summary>
public sealed class ProductAttribute : BaseEntity<long>
{
    public string Name { get; init; } = default!;

    private ProductAttribute() { }

    public static ProductAttribute Create(string tenantId, string name)
    {
        if (string.IsNullOrWhiteSpace(tenantId))
            throw new ArgumentException("Tenant id is required.", nameof(tenantId));
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Attribute name is required.", nameof(name));

        return new ProductAttribute
        {
            Id = 0,
            TenantId = tenantId,
            Name = name,
        };
    }
}
