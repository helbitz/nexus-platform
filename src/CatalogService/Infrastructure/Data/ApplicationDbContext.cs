using Microsoft.EntityFrameworkCore;
using Nexus.Catalog.Domain.Entities;

namespace Nexus.Catalog.Infrastructure.Data;

/// <summary>
/// Entry point for interacting with relational persistence layer (PostgreSQL).
/// Configures schemas, entity mappings and ensures transactional consistency per bounded context.
/// </summary>
public sealed class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<ProductAttribute> Attributes => Set<ProductAttribute>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Domain events (MediatR INotification records) are dispatched in memory
        // and must never be persisted; keep EF from discovering them as entities.
        modelBuilder.Ignore<Nexus.Kernel.DomainEvent>();

        var assembly = typeof(ApplicationDbContext).Assembly;
        modelBuilder.ApplyConfigurationsFromAssembly(assembly);
    }
}