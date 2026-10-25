namespace Nexus.Catalog.Application.Dtos;

// =====================================================================
// Requests (JSON bodies sent by the Angular admin UI)
// =====================================================================

/// <summary>Create/update payload for a product.</summary>
public sealed record ProductInput(
    string Name,
    string? Slug = null,
    decimal Price = 0m,
    string Currency = "USD",
    string? Sku = null,
    string? Description = null,
    string? Status = null,
    long? CategoryId = null,
    long? BrandId = null,
    string? ImageUrl = null);

/// <summary>Create/update payload for a category.</summary>
public sealed record CategoryInput(
    string Name,
    string? Slug = null,
    string? Description = null,
    long? ParentId = null);

/// <summary>Create/update payload for a brand.</summary>
public sealed record BrandInput(
    string Name,
    string? Slug = null,
    string? Logo = null);

/// <summary>Create/update payload for a merchandising collection.</summary>
public sealed record CollectionInput(
    string Name,
    string? Slug = null,
    string? Description = null,
    IReadOnlyList<long>? ProductIds = null);

/// <summary>Create payload for a definable attribute.</summary>
public sealed record AttributeInput(string Name);

// =====================================================================
// Responses
// =====================================================================

/// <summary>Money serialised as a nested object (matches the UI's PriceViewModel).</summary>
public sealed record PriceDto(decimal Amount, string CurrencyCode);

/// <summary>Full product view consumed by the catalog grid and editors.</summary>
public sealed record ProductDto(
    long Id,
    string Name,
    string Slug,
    string? Sku,
    PriceDto Price,
    long? CategoryId,
    string? Category,
    long? BrandId,
    string? Brand,
    string? Description,
    string Status,
    string? ImageUrl,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>Flat category row; the UI assembles the tree client-side.</summary>
public sealed record CategoryDto(
    long Id,
    string Name,
    string Slug,
    string? Description,
    long? ParentId,
    int ProductCount,
    DateTime CreatedAt);

/// <summary>Brand row including its assigned-product count.</summary>
public sealed record BrandDto(
    long Id,
    string Name,
    string Slug,
    string? Logo,
    int ProductCount,
    DateTime CreatedAt);

/// <summary>Collection row including its curated products.</summary>
public sealed record CollectionDto(
    long Id,
    string Name,
    string Slug,
    string? Description,
    IReadOnlyList<ProductDto> Products,
    DateTime CreatedAt);

/// <summary>Definable product attribute row.</summary>
public sealed record AttributeDto(long Id, string Name);
