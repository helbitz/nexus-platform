using Nexus.Kernel;
using Nexus.Catalog.Domain.Entities;
using Nexus.Catalog.Domain.ValueObjects;
using Nexus.Order.Domain.Entities;
using Nexus.Order.Domain.ValueObjects;
using Xunit;

namespace Nexus.UnitTests;

/// <summary>
/// Smoke tests for the core domain invariants. These run without a database
/// and give the CI a real, passing test suite to execute.
/// </summary>
public class DomainTests
{
    [Fact]
    public void Catalog_Money_Validate_AcceptsSupportedCurrency()
    {
        var money = new Money(10m, "USD");
        money.Validate(); // should not throw
    }

    [Fact]
    public void Catalog_Money_Validate_RejectsUnsupportedCurrency()
    {
        var money = new Money(10m, "JPY");
        Assert.Throws<NotSupportedException>(() => { money.Validate(); });
    }

    [Fact]
    public void Catalog_Product_Create_GeneratesSlugFromName_And_RaisesDomainEvent()
    {
        var product = Product.Create(
            "tenant-1", "Blue  Shirt", null, new Money(19.99m, "USD"));

        Assert.Equal("blue-shirt", product.Slug);
        Assert.Single(product.DomainEvents);
    }

    [Fact]
    public void Order_Sku_Validate_RejectsInvalidCharacters()
    {
        var sku = new Sku("ab*");
        Assert.Throws<FormatException>(() => { sku.Validate(); });
    }

    [Fact]
    public void Catalog_Category_Create_RequiresTenantAndName()
    {
        Assert.Throws<ArgumentException>(() =>
            Category.Create("", "Books"));
        Assert.Throws<ArgumentException>(() =>
            Category.Create("tenant-1", "  "));
    }

    [Fact]
    public void Catalog_Category_Create_GeneratesSlug()
    {
        var category = Category.Create("tenant-1", "New Arrivals!");
        Assert.Equal("new-arrivals", category.Slug);
        Assert.Equal("tenant-1", category.TenantId);
    }

    [Fact]
    public void Order_Create_Failure_WhenTenantMissing_ReturnsFailureResult()
    {
        var result = Nexus.Order.Domain.Entities.Order.Create(
            "",
            new CustomerId(Guid.NewGuid()),
            new Address("1 Main", "Town", "ST", "12345", "US"),
            Nexus.Order.Domain.Enums.PaymentMethod.CreditCard);

        Assert.True(result.IsFailure);
        Assert.Contains("Tenant", result.Error!);
    }

    [Fact]
    public void Catalog_ProductSearchDocument_CarriesExpectedFields()
    {
        var doc = new Nexus.Catalog.Application.Search.ProductSearchDocument(
            42, "tenant-1", "Blue Shirt", "blue-shirt", 19.99m, "USD");

        Assert.Equal(42L, doc.Id);
        Assert.Equal("tenant-1", doc.TenantId);
        Assert.Equal("Blue Shirt", doc.Name);
        Assert.Equal("blue-shirt", doc.Slug);
        Assert.Equal(19.99m, doc.PriceAmount);
        Assert.Equal("USD", doc.CurrencyCode);
    }

    [Fact]
    public void Order_AddLineItem_AccumulatesTotal_UsingLineItemCurrency()
    {
        var create = Nexus.Order.Domain.Entities.Order.Create(
            "tenant-1",
            new CustomerId(Guid.NewGuid()),
            new Address("1 Main", "Town", "ST", "12345", "US"),
            Nexus.Order.Domain.Enums.PaymentMethod.CreditCard);
        Assert.True(create.IsSuccess);
        var order = create.Value!;

        order.AddLineItem(new OrderLineItem(
            new ProductId(1), new Sku("ABC-1"), 2, 5.00m, "USD"));
        order.AddLineItem(new OrderLineItem(
            new ProductId(2), new Sku("ABC-2"), 1, 3.50m, "USD"));

        Assert.Equal(13.50m, order.TotalAmount.Amount);
        Assert.Equal("USD", order.TotalAmount.CurrencyCode);
        Assert.Equal(2, order.LineItems.Count);
    }

    [Fact]
    public void Order_AddLineItem_RejectsMixedCurrencies()
    {
        var create = Nexus.Order.Domain.Entities.Order.Create(
            "tenant-1",
            new CustomerId(Guid.NewGuid()),
            new Address("1 Main", "Town", "ST", "12345", "US"),
            Nexus.Order.Domain.Enums.PaymentMethod.CreditCard);
        var order = create.Value!;

        order.AddLineItem(new OrderLineItem(new ProductId(1), new Sku("ABC-1"), 1, 5.00m, "USD"));

        Assert.Throws<InvalidOperationException>(() =>
            order.AddLineItem(new OrderLineItem(new ProductId(2), new Sku("ABC-2"), 1, 5.00m, "EUR")));
    }

    [Fact]
    public void Order_ChangeStatus_UpdatesLifecycleState()
    {
        var create = Nexus.Order.Domain.Entities.Order.Create(
            "tenant-1",
            new CustomerId(Guid.NewGuid()),
            new Address("1 Main", "Town", "ST", "12345", "US"),
            Nexus.Order.Domain.Enums.PaymentMethod.CreditCard);
        var order = create.Value!;

        Assert.Equal(Nexus.Order.Domain.Enums.OrderStatus.Pending, order.Status);

        order.ChangeStatus(Nexus.Order.Domain.Enums.OrderStatus.Shipped);

        Assert.Equal(Nexus.Order.Domain.Enums.OrderStatus.Shipped, order.Status);
    }

    [Fact]
    public void Catalog_Product_Create_WithClassification_AppliesFieldsAndDraftStatus()
    {
        var product = Product.Create(
            "tenant-1", "Blue Shirt", null, new Money(19.99m, "USD"),
            sku: "SHIRT-BLUE",
            description: "A blue shirt",
            status: Nexus.Catalog.Domain.Enums.ProductStatus.Active,
            categoryId: 3,
            brandId: 7);

        Assert.Equal("SHIRT-BLUE", product.Sku);
        Assert.Equal(3, product.CategoryId);
        Assert.Equal(7, product.BrandId);
        Assert.Equal(Nexus.Catalog.Domain.Enums.ProductStatus.Active, product.Status);
    }

    [Fact]
    public void Catalog_Product_Update_ChangesFieldsAndRaisesNoNewEvents()
    {
        var product = Product.Create("tenant-1", "Blue Shirt", null, new Money(19.99m, "USD"));
        var eventsBefore = product.DomainEvents.Count;

        product.Update(
            "Green Shirt", "green-shirt", new Money(24.99m, "USD"),
            "SHIRT-GRN", null, Nexus.Catalog.Domain.Enums.ProductStatus.Archived,
            null, null, null);

        Assert.Equal("Green Shirt", product.Name);
        Assert.Equal("green-shirt", product.Slug);
        Assert.Equal(24.99m, product.Price.Amount);
        Assert.Equal(Nexus.Catalog.Domain.Enums.ProductStatus.Archived, product.Status);
        Assert.Equal(eventsBefore, product.DomainEvents.Count);
    }
}