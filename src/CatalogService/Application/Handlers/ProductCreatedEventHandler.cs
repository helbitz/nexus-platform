using System.Threading;
using System.Threading.Tasks;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Nexus.Catalog.Application.Search;
using Nexus.Catalog.Domain.Events;
using Nexus.Catalog.Infrastructure.Data;
using Nexus.Catalog.Infrastructure.Search;

namespace Nexus.Catalog.Application.Handlers;

/// <summary>
/// Outbound handler for ProductCreatedEvent. Hydrates the full product
/// from the database and indexes it into Elasticsearch (the "Search
/// Index Adapter" from the component diagram). In a complete system
/// this handler would also publish the event to the message broker.
/// </summary>
public sealed class ProductCreatedEventHandler : INotificationHandler<ProductCreatedEvent>
{
    private readonly ILogger<ProductCreatedEventHandler> _logger;
    private readonly ElasticsearchProductIndexer _indexer;
    private readonly ApplicationDbContext _db;

    public ProductCreatedEventHandler(
        ILogger<ProductCreatedEventHandler> logger,
        ElasticsearchProductIndexer indexer,
        ApplicationDbContext db)
    {
        _logger = logger;
        _indexer = indexer;
        _db = db;
    }

    public async Task Handle(ProductCreatedEvent notification, CancellationToken cancellationToken)
    {
        _logger.LogInformation(
            "Domain event ProductCreated: ProductId={ProductId}, Name={Name}",
            notification.ProductId, notification.Name);

        // Hydrate the product aggregate from the database so we can
        // index its complete, real data into Elasticsearch.
        var product = await _db.Products
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == notification.ProductId, cancellationToken);

        if (product is null)
        {
            _logger.LogWarning(
                "ProductCreatedEvent referenced a product that could not be found: ProductId={ProductId}",
                notification.ProductId);
            return;
        }

        await _indexer.IndexAsync(new ProductSearchDocument(
            product.Id,
            product.TenantId,
            product.Name,
            product.Slug,
            product.Price.Amount,
            product.Price.CurrencyCode), cancellationToken);
    }
}
