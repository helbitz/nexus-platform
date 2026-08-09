using Microsoft.EntityFrameworkCore;
using Nexus.Order.Domain.Entities;

namespace Nexus.Order.Infrastructure.Data;

/// <summary>EF Core context for the Order bounded context.</summary>
public sealed class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<Nexus.Order.Domain.Entities.Order> Orders => Set<Nexus.Order.Domain.Entities.Order>();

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
