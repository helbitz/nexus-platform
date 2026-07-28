namespace Nexus.Kernel;

/// <summary>
/// Marker interface for aggregate roots. The generic parameter is the primary domain event type
/// this aggregate raises (used by MediatR pipeline conventions).
/// </summary>
public interface IAggregateRoot<TEvent> where TEvent : DomainEvent { }
