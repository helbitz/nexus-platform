using Nexus.Kernel;

namespace Nexus.Kernel;

/// <summary>
/// Immutable Money value object representing monetary amounts with currency awareness.
/// Shared across bounded contexts to avoid drift between Catalog and Order.
/// </summary>
public sealed record Money(decimal Amount, string CurrencyCode) : IValueObject<Money>
{
    public static readonly HashSet<string> SupportedCurrencies = new(StringComparer.OrdinalIgnoreCase) { "USD", "EUR", "GBP" };

    // Parameterless constructor for EF Core / ORM materialization.
    private Money() : this(0m, null!) { }

    /// <inheritdoc />
    public void Validate()
    {
        if (!SupportedCurrencies.Contains(CurrencyCode))
            throw new NotSupportedException($"Currency '{CurrencyCode}' is not supported.");

        if (Amount < 0)
            throw new ArgumentOutOfRangeException(nameof(Amount), "Price amount cannot be negative.");
    }

    public static Money operator +(Money left, Money right) => left.CurrencyCode == right.CurrencyCode
        ? new(left.Amount + right.Amount, left.CurrencyCode)
        : throw new InvalidOperationException("Cannot add different currencies together.");

    public bool IsZero() => Amount <= 0m;
}
