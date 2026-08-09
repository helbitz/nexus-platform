using Nexus.Kernel;
using Nexus.Order.Domain.ValueObjects;

namespace Nexus.Order.Domain.Entities;

/// <summary>A single line item within an order.</summary>
public sealed record OrderLineItem(
    ProductId ProductId,
    Sku ItemSku,
    int Quantity,
    decimal UnitPrice,
    string CurrencyCode = "USD")
{
    // Parameterless constructor for EF Core materialization (disambiguates the
    // primary constructor from the record's synthesized copy constructor).
    private OrderLineItem() : this(null!, null!, 0, 0m, "USD") { }

    public decimal Subtotal() => Quantity * UnitPrice;

    public Money SubtotalMoney() => new Money(Subtotal(), CurrencyCode);
}
