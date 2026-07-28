using MediatR;

namespace Nexus.Kernel;

/// <summary>
/// Base class for all domain events raised by aggregates.
/// Implements MediatR's INotification so events can be dispatched through the
/// mediation pipeline (and, in turn, published to the message broker).
/// </summary>
public abstract record DomainEvent : INotification
{
    public Guid EventId { get; init; } = Guid.NewGuid();
    public DateTime OccurredOn { get; init; } = DateTime.UtcNow;
    public string EventType => GetType().FullName!;
}
