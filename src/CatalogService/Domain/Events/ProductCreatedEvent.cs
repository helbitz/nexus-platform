using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Events;

/// <summary>
/// Raised when a new product is created in the catalog.
/// <see cref="ProductId"/> is database-generated; it is stamped with the real value
/// by <see cref="Nexus.Kernel.EntityFrameworkExtensions.SaveChangesWithEventsAsync"/>
/// after the INSERT, before handlers run.
/// </summary>
public sealed record ProductCreatedEvent : DomainEvent, IAggregateStampedEvent
{
    public long ProductId { get; internal set; }
    public string Name { get; init; } = string.Empty;

    public void SetAggregateId(string id)
    {
        if (long.TryParse(id, out var parsed))
            ProductId = parsed;
    }
}

/// <summary>
/// Raised when a variant is added to an existing product. Carries the existing
/// aggregate id directly (the product id is known at mutation time).
/// </summary>
public sealed record ProductVariantAdded(long ProductId, string TenantId) : DomainEvent;

/// <summary>Raised when a product is removed from the catalog (search-index cleanup).</summary>
public sealed record ProductDeletedEvent : DomainEvent, IAggregateStampedEvent
{
    public ProductDeletedEvent(long productId = 0) => ProductId = productId;

    public long ProductId { get; set; }

    public void SetAggregateId(string id)
    {
        if (long.TryParse(id, out var parsed))
            ProductId = parsed;
    }
}
