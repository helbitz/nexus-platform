using Nexus.Kernel;

namespace Nexus.Kernel;

/// <summary>
/// Represents a Stock Keeping Unit (SKU) value object used to uniquely identify
/// product variants. Shared across bounded contexts.
/// </summary>
public sealed record Sku(string Value) : IValueObject<Sku>
{
    public static readonly int MaxLength = 32;

    // Parameterless constructor for EF Core / ORM materialization.
    private Sku() : this("") { }

    public string GetValue() => Value ?? throw new InvalidOperationException("SKU cannot be null.");

    /// <inheritdoc />
    public void Validate()
    {
        if (string.IsNullOrWhiteSpace(Value))
            throw new ArgumentException("SKU must not be empty.", nameof(Value));

        if (!System.Text.RegularExpressions.Regex.IsMatch(
                Value, @"^[A-Z0-9\-_]+$", System.Text.RegularExpressions.RegexOptions.None) ||
            Value.Length > MaxLength)
            throw new FormatException($"Invalid SKU format. Must match [A-Z0-9_-]{{1,{MaxLength}}}.");
    }
}
