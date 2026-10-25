using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;

namespace Nexus.Kernel;

/// <summary>
/// EF Core helper that persists changes and then dispatches any domain events
/// queued by aggregates during the unit of work. Events are captured *after*
/// SaveChangesAsync so that generated identity columns (e.g. Product.Id) are
/// already populated when handlers run.
///
/// This is the in-process half of the documented Outbox pattern: events are
/// raised transactionally with the entity and dispatched here. For durable,
/// at-least-once delivery across restarts, write the events to an Outbox table
/// and have a background worker publish them to the broker (see docs).
/// </summary>
public static class EntityFrameworkExtensions
{
    public static async Task<int> SaveChangesWithEventsAsync(
        this DbContext context,
        IDomainEventDispatcher dispatcher,
        CancellationToken cancellationToken = default)
    {
        // Deleted entries are detached from the tracker by SaveChanges, so their
        // queued events must be captured *before* persisting. Their aggregate ids
        // are already known, so no stamping is needed for them.
        var deletedEvents = context.ChangeTracker
            .Entries<EntityBase>()
            .Where(e => e.State == EntityState.Deleted)
            .SelectMany(e => e.Entity.DequeueAndClearDomainEvents())
            .ToList();

        var affected = await context.SaveChangesAsync(cancellationToken);

        var events = context.ChangeTracker
            .Entries<EntityBase>()
            // For aggregates whose key is database-generated (identity columns),
            // the id is only known now — after the INSERT. Stamp any events that
            // carry the aggregate id so handlers never observe the pre-insert
            // placeholder (0 / empty Guid).
            .SelectMany(entry =>
            {
                var aggregateId = entry.Property(nameof(BaseEntity<long>.Id)).CurrentValue?.ToString();
                return entry.Entity.DequeueAndClearDomainEvents()
                    .Select(ev => (aggregateId, ev));
            })
            .Select(x =>
            {
                if (x.ev is IAggregateStampedEvent stamped && !string.IsNullOrEmpty(x.aggregateId))
                    stamped.SetAggregateId(x.aggregateId);

                return x.ev;
            })
            .ToList();

        events.AddRange(deletedEvents);

        if (events.Count > 0)
            await dispatcher.DispatchAsync(events, cancellationToken);

        return affected;
    }
}
