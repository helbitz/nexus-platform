using Nexus.Kernel;

namespace Nexus.Order.Domain.ValueObjects;

/// <summary>Strongly-typed identifier for a customer in the Identity Service.</summary>
public sealed record CustomerId(Guid Value) : IValueObject<CustomerId>
{
    // Parameterless constructor for EF Core materialization of the owned type.
    private CustomerId() : this(Guid.Empty) { }

    /// <inheritdoc />
    public void Validate()
    {
        if (Value == Guid.Empty)
            throw new ArgumentException("Customer ID cannot be empty.", nameof(Value));
    }
}
