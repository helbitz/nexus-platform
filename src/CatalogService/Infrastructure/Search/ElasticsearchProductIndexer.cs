using System.Threading;
using System.Threading.Tasks;
using Elastic.Clients.Elasticsearch;
using Elastic.Clients.Elasticsearch.Core.Bulk;
using Elastic.Clients.Elasticsearch.IndexManagement;
using Elastic.Transport;
using Nexus.Catalog.Application.Search;

namespace Nexus.Catalog.Infrastructure.Search;

/// <summary>
/// Adapter that writes product documents into Elasticsearch. This is the
/// "Search Index Adapter (Elasticsearch)" from the Catalog component diagram.
/// The index is created on first use; in production you'd manage mappings via
/// an ILM policy / index template instead.
/// </summary>
public sealed class ElasticsearchProductIndexer
{
    private readonly ElasticsearchClient _client;
    private readonly ILogger<ElasticsearchProductIndexer> _logger;
    private const string IndexName = "nexus-products";

    public ElasticsearchProductIndexer(ElasticsearchClient client, ILogger<ElasticsearchProductIndexer> logger)
    {
        _client = client;
        _logger = logger;
    }

    public async Task IndexAsync(ProductSearchDocument doc, CancellationToken cancellationToken = default)
    {
        var response = await _client.IndexAsync(doc, i => i.Index(IndexName).Id(doc.Id.ToString()), cancellationToken);
        if (!response.IsValidResponse)
            _logger.LogWarning("Failed to index product {ProductId} into Elasticsearch: {Error}", doc.Id, response.DebugInformation);
    }

    /// <summary>Removes a product document (called when a product is deleted).</summary>
    public async Task DeleteAsync(long productId, CancellationToken cancellationToken = default)
    {
        var response = await _client.DeleteAsync<ProductSearchDocument>(productId.ToString(), d => d.Index(IndexName), cancellationToken);
        // Deleting an already-absent document is not an error condition.
        if (!response.IsValidResponse && response.ApiCallDetails.HttpStatusCode != 404)
            _logger.LogWarning("Failed to remove product {ProductId} from Elasticsearch: {Error}", productId, response.DebugInformation);
    }

    /// <summary>Simple term/keyword search across product names.</summary>
    public async Task<IReadOnlyList<ProductSearchDocument>> SearchAsync(string query, string tenantId, CancellationToken cancellationToken = default)
    {
        var response = await _client.SearchAsync<ProductSearchDocument>(s => s
            .Index(IndexName)
            .Query(q => q
                .Bool(b => b
                    .Must(m => m.Match(mt => mt.Field(p => p.Name).Query(query)))
                    // TenantId is mapped as text (with a keyword sub-field), so a
                    // term query against the analyzed field would only match
                    // tokenized fragments. Filter on the exact keyword value.
                    .Filter(f => f.Term(t => t.Field(p => p.TenantId.Suffix("keyword")).Value(tenantId))))),
            cancellationToken);

        if (!response.IsValidResponse)
        {
            _logger.LogWarning("Elasticsearch search failed: {Error}", response.DebugInformation);
            return Array.Empty<ProductSearchDocument>();
        }

        return response.Documents.ToList();
    }
}
