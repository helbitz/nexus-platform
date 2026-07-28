using System.Threading;
using System.Threading.Tasks;
using MediatR;

namespace Nexus.Catalog.Infrastructure.Messaging;

/// <summary>
/// Dispatches domain events through MediatR. Notification handlers (which can
/// forward to the message broker via MassTransit/RabbitMQ) subscribe to the
/// concrete event types raised by the catalog aggregate.
/// </summary>
public sealed class MediatRDomainEventDispatcher : Nexus.Kernel.IDomainEventDispatcher
{
    private readonly IMediator _mediator;

    public MediatRDomainEventDispatcher(IMediator mediator) => _mediator = mediator;

    public async Task DispatchAsync(
        IReadOnlyList<Nexus.Kernel.DomainEvent> events,
        CancellationToken cancellationToken = default)
    {
        foreach (var domainEvent in events)
            await _mediator.Publish(domainEvent, cancellationToken);
    }
}
