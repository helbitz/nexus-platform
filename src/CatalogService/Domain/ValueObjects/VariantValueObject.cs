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
    /// <inheritdoc />
    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Name))
            throw new ArgumentException("Variant name is required.", nameof(Name));

        VariantSku.Validate();
    }
}
