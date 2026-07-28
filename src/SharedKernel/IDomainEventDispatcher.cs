using System.Threading;
using System.Threading.Tasks;

namespace Nexus.Kernel;

/// <summary>
/// Abstraction for dispatching domain events raised by aggregates.
/// The concrete implementation (e.g. MediatR-backed) lives in each service's
/// infrastructure layer so the kernel stays free of transport concerns.
/// </summary>
public interface IDomainEventDispatcher
{
    Task DispatchAsync(IReadOnlyList<DomainEvent> events, CancellationToken cancellationToken = default);
}
