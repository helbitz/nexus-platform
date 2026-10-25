using Nexus.Kernel;
using Nexus.Order.Domain.Events;
using Nexus.Order.Domain.ValueObjects;

namespace Nexus.Order.Domain.Entities;

/// <summary>Aggregate root managing customer purchase orders through their lifecycle.</summary>
public sealed class Order : BaseEntity<Guid>, IAggregateRoot<OrderConfirmedEvent>
{
    private readonly List<OrderLineItem> _lineItems = [];

    public CustomerId Customer { get; init; } = default!;
    public IReadOnlyCollection<OrderLineItem> LineItems => _lineItems.AsReadOnly();
    public Money TotalAmount { get; private set; } = new Money(0m, "USD");
    public Address ShippingAddress { get; init; } = null!;
    public Enums.PaymentMethod SelectedPaymentMethod { get; internal set; }

    /// <summary>Fulfilment lifecycle state (Kanban column in the admin UI).</summary>
    public Enums.OrderStatus Status { get; private set; } = Enums.OrderStatus.Pending;

    // EF Core constructor
    private Order() { }

    public static Result<Order> Create(
        string tenantId,
        CustomerId customerId,
        Address shippingAddress,
        Enums.PaymentMethod method,
        string currency = "USD")
    {
        try
        {
            if (string.IsNullOrWhiteSpace(tenantId))
                return Result.Failure<Order>("Tenant id is required.");

            customerId.Validate();
            shippingAddress.Validate();

            var order = new Order
            {
                Id = Guid.NewGuid(),
                TenantId = tenantId,
                Customer = customerId,
                ShippingAddress = shippingAddress,
                SelectedPaymentMethod = method,
                // Currency fixed at creation; line items must match. Amount is
                // updated when line items are added.
                TotalAmount = new Money(0m, currency),
            };

            return Result<Order>.Success(order);
        }
        catch (Exception ex)
        {
            return Result.Failure<Order>($"Failed to create order: {ex.Message}");
        }
    }

    /// <summary>The single currency all line items in this order share.</summary>
    public string Currency => TotalAmount.CurrencyCode;

    public void AddLineItem(OrderLineItem item)
    {
        if (item.CurrencyCode != TotalAmount.CurrencyCode)
            throw new InvalidOperationException(
                $"Cannot mix currencies in one order: order currency is {TotalAmount.CurrencyCode} but the line item uses {item.CurrencyCode}.");

        _lineItems.Add(item);
        TotalAmount = TotalAmount + item.SubtotalMoney();
    }

    /// <summary>Moves the order to a new fulfilment state (Kanban transition).</summary>
    public void ChangeStatus(Enums.OrderStatus status)
    {
        Status = status;
        UpdatedAt = DateTime.UtcNow;
    }

    /// <summary>Confirms receipt of inventory reservation and emits event.</summary>
    public void ConfirmReservation(Guid reservationId)
    {
        AddDomainEvent(new OrderConfirmedEvent(Id, reservationId));
    }
}
