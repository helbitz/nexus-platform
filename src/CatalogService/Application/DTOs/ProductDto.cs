namespace Nexus.Catalog.Application.Dtos;

/// <summary>
/// Backwards-compatible summary projection used by lightweight endpoints.
/// The canonical view is <see cref="ProductDto"/>.
/// </summary>
public sealed record ProductSummary(
    long Id,
    string Name,
    decimal PriceAmount,
    string CurrencyCode);
