using Nexus.Kernel;

namespace Nexus.Order.Domain.ValueObjects;

/// <summary>Shipping address for an order.</summary>
public sealed record Address(
    string Street,
    string City,
    string State,
    string PostalCode,
    string Country) : IValueObject<Address>
{
    // Parameterless constructor for EF Core materialization (same reason as
    // Money/VariantValueObject: disambiguates the primary constructor from the
    // record's synthesized copy constructor so the model can build).
    private Address() : this("", "", "", "", "") { }

    /// <inheritdoc />
    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Street))
            throw new ArgumentException("Street is required.", nameof(Street));
        if (string.IsNullOrWhiteSpace(City))
            throw new ArgumentException("City is required.", nameof(City));
        if (string.IsNullOrWhiteSpace(Country))
            throw new ArgumentException("Country is required.", nameof(Country));
    }
}
