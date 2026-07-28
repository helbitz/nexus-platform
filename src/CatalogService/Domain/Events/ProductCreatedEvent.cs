using Nexus.Kernel;

namespace Nexus.Catalog.Domain.Events;

/// <summary>Raised when a new product is created in the catalog.</summary>
public sealed record ProductCreatedEvent(long ProductId, string Name) : DomainEvent;

/// <summary>Raised when a variant is added to an existing product.</summary>
public sealed record ProductVariantAdded(long ProductId, string TenantId) : DomainEvent;
