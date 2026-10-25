namespace Nexus.Kernel;

/// <summary>
/// Domain events that carry the identifier of the aggregate they were raised by,
/// where that identifier is only known after the aggregate row has been inserted
/// (e.g. PostgreSQL identity columns). The identifier is stamped by
/// <see cref="EntityFrameworkExtensions.SaveChangesWithEventsAsync"/> after
/// SaveChanges has materialised the database-generated key, and before the event
/// is dispatched — so handlers always observe the real aggregate id.
/// </summary>
public interface IAggregateStampedEvent
{
    /// <summary>Assigns the aggregate id (stringified form of the entity key).</summary>
    void SetAggregateId(string id);
}
