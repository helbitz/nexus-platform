using System.Collections.ObjectModel;

namespace Nexus.Kernel;

/// <summary>
/// Non-generic base for any entity that can accumulate domain events.
/// Split out from <see cref="BaseEntity{TId}"/> so the event-collection logic
/// can be found via a single, non-generic type in EF Core's ChangeTracker.
/// </summary>
public abstract class EntityBase
{
    private readonly List<DomainEvent> _domainEvents = new();

    /// <summary>
    /// Snapshot of domain events to dispatch. Callers should drain this after persistence.
    /// </summary>
    public IReadOnlyCollection<DomainEvent> DomainEvents => _domainEvents.AsReadOnly();

    protected void AddDomainEvent(DomainEvent @event) => _domainEvents.Add(@event);

    /// <summary>
    /// Call after the entity has been persisted so events can be dispatched.
    /// </summary>
    public IReadOnlyList<DomainEvent> DequeueAndClearDomainEvents()
    {
        var snapshot = new List<DomainEvent>(_domainEvents);
        _domainEvents.Clear();
        return snapshot;
    }
}

/// <summary>
/// Base entity with a strongly-typed identifier, a tenant id (multi-tenancy),
/// and a collection of pending domain events.
/// </summary>
public abstract class BaseEntity<TId> : EntityBase
{
    public TId Id { get; protected init; } = default!;

    /// <summary>Tenant this entity belongs to (multi-tenant SaaS isolation).</summary>
    public string TenantId { get; protected init; } = default!;

    /// <summary>Creation instant (UTC). Set when the aggregate is constructed.</summary>
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;

    /// <summary>Last-update instant (UTC). Touch explicitly on mutation.</summary>
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
