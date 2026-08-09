using Nexus.Kernel;

namespace Nexus.Order.Domain.ValueObjects;

/// <summary>Unique identifier for a product, passed from Catalog Service during reservation flow.</summary>
public sealed record ProductId(long Value) : IValueObject<ProductId>
{
    // Parameterless constructor for EF Core materialization of the owned type.
    private ProductId() : this(0) { }

    /// <inheritdoc />
    public void Validate()
    {
        if (Value <= 0)
            throw new ArgumentException("Product ID must be positive.", nameof(Value));
    }
}
