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
    public decimal Subtotal() => Quantity * UnitPrice;

    public Money SubtotalMoney() => new Money(Subtotal(), CurrencyCode);
}
