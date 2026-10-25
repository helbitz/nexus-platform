namespace Nexus.Order.Domain.Enums;

/// <summary>
/// Fulfilment lifecycle of an order. The admin UI's Kanban board moves orders
/// through these states via PUT /orders/{id}/status.
/// </summary>
public enum OrderStatus
{
    Pending = 0,
    Processing = 1,
    Shipped = 2,
    Delivered = 3,
    Cancelled = 4,
}
