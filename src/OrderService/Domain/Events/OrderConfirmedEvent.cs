using Nexus.Kernel;

namespace Nexus.Order.Domain.Events;

/// <summary>Raised when an order is confirmed after inventory reservation.</summary>
public sealed record OrderConfirmedEvent(Guid OrderId, Guid ReservationId) : DomainEvent;
