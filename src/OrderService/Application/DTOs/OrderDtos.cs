namespace Nexus.Order.Application.Dtos;

// =====================================================================
// Requests (JSON bodies sent by the Angular admin UI)
// =====================================================================

/// <summary>One line item in a create-order request.</summary>
public sealed record OrderLineItemInput(
    long ProductId,
    string Sku,
    int Quantity,
    decimal UnitPrice,
    string? Currency = null);

/// <summary>Flat create-order payload matching the UI's order form.</summary>
public sealed record CreateOrderRequest(
    Guid CustomerId,
    string Street,
    string City,
    string State,
    string PostalCode,
    string Country,
    string PaymentMethod,
    string? Currency = null,
    IReadOnlyList<OrderLineItemInput>? Items = null);

/// <summary>Status transition body for the Kanban board.</summary>
public sealed record UpdateOrderStatusRequest(string Status);

// =====================================================================
// Responses
// =====================================================================

/// <summary>Sku serialised as an object ({ value }) to match the UI template.</summary>
public sealed record SkuValueDto(string Value);

/// <summary>Compact line item for list/summary views.</summary>
public sealed record OrderLineItemSummaryDto(
    long ProductId,
    SkuValueDto ItemSku,
    int Quantity);

/// <summary>Order row used by the list endpoint and recent-orders widgets.</summary>
public sealed record OrderSummaryDto(
    Guid Id,
    Guid CustomerId,
    decimal TotalAmount,
    string Currency,
    string? ShippingCity,
    string PaymentMethod,
    string SelectedPaymentMethod,
    string Status,
    DateTime CreatedAt,
    IReadOnlyList<OrderLineItemSummaryDto> LineItems);

/// <summary>Full line item view; carries alias fields so all UI templates resolve.</summary>
public sealed record OrderLineItemViewDto(
    long ProductId,
    SkuValueDto ItemSku,
    string Sku,
    string ProductSku,
    int Quantity,
    decimal UnitPrice,
    string CurrencyCode,
    decimal Subtotal);

/// <summary>Full order detail (GET /orders/{id}).</summary>
public sealed record OrderDetailDto(
    Guid Id,
    Guid CustomerId,
    decimal TotalAmount,
    string Currency,
    string Status,
    string SelectedPaymentMethod,
    AddressDto ShippingAddress,
    IReadOnlyList<OrderLineItemViewDto> LineItems,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>Shipping address view.</summary>
public sealed record AddressDto(string Street, string City, string State, string PostalCode, string Country);

// =====================================================================
// Analytics (GET /analytics/dashboard — merged with catalog counts by the gateway)
// =====================================================================

public sealed record RevenueMetricDto(string Date, decimal Revenue, int Orders, decimal AvgOrderValue);

public sealed record ProductPerformanceDto(long Id, string Name, decimal Revenue, int UnitsSold, int Orders);

public sealed record OrderStatusDistributionDto(string Status, int Count, decimal Percentage);

/// <summary>
/// Order-derived dashboard metrics. <c>totalProducts</c> is filled by the
/// gateway from the catalog service; this DTO leaves it at 0.
/// </summary>
public sealed record DashboardMetricsDto(
    decimal TotalRevenue,
    int TotalOrders,
    int TotalProducts,
    int TotalCustomers,
    decimal ConversionRate,
    IReadOnlyList<RevenueMetricDto> RevenueTrend,
    IReadOnlyList<ProductPerformanceDto> TopProducts,
    IReadOnlyList<OrderStatusDistributionDto> OrderStatus,
    IReadOnlyList<OrderSummaryDto> RecentOrders);
