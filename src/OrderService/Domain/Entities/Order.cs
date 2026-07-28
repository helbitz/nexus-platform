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

    // EF Core constructor
    private Order() { }

    public static Result<Order> Create(
        string tenantId,
        CustomerId customerId,
        Address shippingAddress,
        Enums.PaymentMethod method)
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
                TotalAmount = new Money(0m, "USD"), // Updated when line items are added
            };

            return Result<Order>.Success(order);
        }
        catch (Exception ex)
        {
            return Result.Failure<Order>($"Failed to create order: {ex.Message}");
        }
    }

    public void AddLineItem(OrderLineItem item)
    {
        _lineItems.Add(item);
        TotalAmount = TotalAmount + item.SubtotalMoney();
    }

    /// <summary>Confirms receipt of inventory reservation and emits event.</summary>
    public void ConfirmReservation(Guid reservationId)
    {
        AddDomainEvent(new OrderConfirmedEvent(Id, reservationId));
    }
}
