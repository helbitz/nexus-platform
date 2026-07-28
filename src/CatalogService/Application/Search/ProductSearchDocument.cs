namespace Nexus.Catalog.Application.Search;

/// <summary>Flat document indexed into Elasticsearch for product search.</summary>
public sealed record ProductSearchDocument(
    long Id,
    string TenantId,
    string Name,
    string Slug,
    decimal PriceAmount,
    string CurrencyCode);
