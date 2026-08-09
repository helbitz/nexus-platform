using Nexus.Kernel;

namespace Nexus.Catalog.Domain.ValueObjects;

/// <summary>
/// Represents a product variant (e.g. size, color combination) tied to an aggregate root.
/// </summary>
public sealed record VariantValueObject(
    string Name,
    string AttributeName,
    string AttributeValue,
    Sku VariantSku) : IValueObject<VariantValueObject>
{
    // Parameterless constructor for EF Core materialization. Without it, EF's
    // ConstructorBindingConvention cannot disambiguate the primary constructor
    // (which takes a Sku value object) from the record's synthesized copy
    // constructor, and the model fails to build at startup.
    private VariantValueObject() : this("", "", "", new Sku("")) { }

    /// <inheritdoc />

    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Name))
            throw new ArgumentException("Variant name is required.", nameof(Name));

        VariantSku.Validate();
    }
}
