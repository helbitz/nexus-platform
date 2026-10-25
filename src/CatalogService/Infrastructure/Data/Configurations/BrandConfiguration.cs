using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Nexus.Catalog.Domain.Entities;

namespace Nexus.Catalog.Infrastructure.Data.Configurations;

public sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> builder)
    {
        builder.ToTable("Brands", "catalog");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Name).IsRequired().HasMaxLength(128);
        builder.Property(b => b.Slug).IsRequired().HasMaxLength(160);
        builder.Property(b => b.Logo).HasMaxLength(1024);
        builder.HasIndex(b => new { b.TenantId, b.Slug }).IsUnique();
    }
}
