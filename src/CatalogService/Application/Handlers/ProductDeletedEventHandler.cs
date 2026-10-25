using System.Threading;
using System.Threading.Tasks;
using MediatR;
using Microsoft.Extensions.Logging;
using Nexus.Catalog.Domain.Events;
using Nexus.Catalog.Infrastructure.Search;

namespace Nexus.Catalog.Application.Handlers;

/// <summary>
/// Removes the product document from the search index after the product row is deleted.
/// </summary>
public sealed class ProductDeletedEventHandler : INotificationHandler<ProductDeletedEvent>
{
    private readonly ILogger<ProductDeletedEventHandler> _logger;
    private readonly ElasticsearchProductIndexer _indexer;

    public ProductDeletedEventHandler(ILogger<ProductDeletedEventHandler> logger, ElasticsearchProductIndexer indexer)
    {
        _logger = logger;
        _indexer = indexer;
    }

    public async Task Handle(ProductDeletedEvent notification, CancellationToken cancellationToken)
    {
        _logger.LogInformation("Domain event ProductDeleted: ProductId={ProductId}", notification.ProductId);
        await _indexer.DeleteAsync(notification.ProductId, cancellationToken);
    }
}
