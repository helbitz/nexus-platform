using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Nexus.Catalog.Domain.Entities;

namespace Nexus.Catalog.Infrastructure.Data.Configurations;

/// <summary>EF Core configuration for the Product entity.</summary>
public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Products", "catalog");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).UseIdentityColumn();

        builder.Property(p => p.Name)
            .IsRequired()
            .HasMaxLength(256);

        builder.Property(p => p.Slug)
            .IsRequired()
            .HasMaxLength(320);

        // Slugs are unique per tenant (multi-tenant isolation), not globally.
        builder.HasIndex(p => new { p.TenantId, p.Slug }).IsUnique();

        builder.Property(p => p.Sku).HasMaxLength(64);
        builder.Property(p => p.ImageUrl).HasMaxLength(1024);
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(32);

        // Optional classification with null-out on referenced-row deletion.
        builder.HasOne(p => p.Category)
            .WithMany()
            .HasForeignKey(p => p.CategoryId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(p => p.Brand)
            .WithMany()
            .HasForeignKey(p => p.BrandId)
            .OnDelete(DeleteBehavior.SetNull);

        // Value objects owned by Product
        builder.OwnsOne(p => p.Price, price =>
        {
            price.Property(m => m.Amount).HasColumnName("PriceAmount").IsRequired();
            price.Property(m => m.CurrencyCode).HasColumnName("CurrencyCode").HasMaxLength(3).IsRequired();
        });

        // Variants collection
        builder.OwnsMany(p => p.Variants, variant =>
        {
            variant.ToTable("ProductVariants", "catalog");
            variant.WithOwner().HasForeignKey("ProductId");
            variant.Property(v => v.Name).HasMaxLength(128);
            variant.Property(v => v.AttributeName).HasMaxLength(64);
            variant.Property(v => v.AttributeValue).HasMaxLength(128);

            variant.OwnsOne(v => v.VariantSku, sku =>
            {
                sku.Property(s => s.Value).HasColumnName("VariantSku").HasMaxLength(32).IsRequired();
            });
        });
    }
}
