using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Nexus.Catalog.Domain.Entities;

namespace Nexus.Catalog.Infrastructure.Data.Configurations;

public sealed class CollectionConfiguration : IEntityTypeConfiguration<Collection>
{
    public void Configure(EntityTypeBuilder<Collection> builder)
    {
        builder.ToTable("Collections", "catalog");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Name).IsRequired().HasMaxLength(128);
        builder.Property(c => c.Slug).IsRequired().HasMaxLength(160);
        builder.Property(c => c.Description).HasMaxLength(1024);
        builder.HasIndex(c => new { c.TenantId, c.Slug }).IsUnique();

        // Curated products (implicit many-to-many join table).
        builder.HasMany(c => c.Products)
            .WithMany()
            .UsingEntity(join => join.ToTable("CollectionProducts", "catalog"));
    }
}
