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
        var affected = await context.SaveChangesAsync(cancellationToken);

        var events = context.ChangeTracker
            .Entries<EntityBase>()
            .Select(e => e.Entity)
            .SelectMany(e => e.DequeueAndClearDomainEvents())
            .ToList();

        if (events.Count > 0)
            await dispatcher.DispatchAsync(events, cancellationToken);

        return affected;
    }
}
