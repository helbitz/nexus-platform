using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Nexus.Order.Domain.Entities;

namespace Nexus.Order.Infrastructure.Data.Configurations;

/// <summary>EF Core configuration for the Order entity.</summary>
public sealed class OrderConfiguration : IEntityTypeConfiguration<Nexus.Order.Domain.Entities.Order>
{
    public void Configure(EntityTypeBuilder<Nexus.Order.Domain.Entities.Order> builder)
    {
        builder.ToTable("Orders", "orders");

        builder.HasKey(o => o.Id);

        // CustomerId value object
        builder.OwnsOne(o => o.Customer, customer =>
        {
            customer.Property(c => c.Value).HasColumnName("CustomerId").IsRequired();
        });

        // Money value object for total
        builder.OwnsOne(o => o.TotalAmount, money =>
        {
            money.Property(m => m.Amount).HasColumnName("TotalAmount").IsRequired();
            money.Property(m => m.CurrencyCode).HasMaxLength(3).IsRequired();
        });

        // Address value object
        builder.OwnsOne(o => o.ShippingAddress, address =>
        {
            address.Property(a => a.Street).HasMaxLength(256).IsRequired();
            address.Property(a => a.City).HasMaxLength(128).IsRequired();
            address.Property(a => a.State).HasMaxLength(128);
            address.Property(a => a.PostalCode).HasMaxLength(20).IsRequired();
            address.Property(a => a.Country).HasMaxLength(64).IsRequired();
        });

        // Payment method enum as string column
        builder.Property(o => o.SelectedPaymentMethod)
            .HasConversion<string>()
            .HasMaxLength(32);

        // Fulfilment status enum as string column
        builder.Property(o => o.Status)
            .HasConversion<string>()
            .HasMaxLength(32);

        // Line items collection
        builder.OwnsMany(o => o.LineItems, item =>
        {
            item.ToTable("OrderLineItems", "orders");
            item.WithOwner().HasForeignKey("OrderId");
            item.Property(i => i.Quantity).IsRequired();
            item.Property(i => i.UnitPrice).IsRequired();

            item.OwnsOne(i => i.ProductId, pid =>
            {
                pid.Property(p => p.Value).HasColumnName("ProductId").HasMaxLength(64).IsRequired();
            });

            item.OwnsOne(i => i.ItemSku, sku =>
            {
                sku.Property(s => s.Value).HasColumnName("ItemSku").HasMaxLength(32).IsRequired();
            });
        });
    }
}
