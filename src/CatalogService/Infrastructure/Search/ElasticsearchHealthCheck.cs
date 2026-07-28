using System.Threading;
using System.Threading.Tasks;
using Elastic.Clients.Elasticsearch;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Nexus.Catalog.Infrastructure.Search;

/// <summary>Health check that verifies the Elasticsearch cluster is reachable.</summary>
public sealed class ElasticsearchHealthCheck : IHealthCheck
{
    private readonly ElasticsearchClient _client;

    public ElasticsearchHealthCheck(ElasticsearchClient client) => _client = client;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await _client.PingAsync(cancellationToken: cancellationToken);
            return response.IsValidResponse
                ? HealthCheckResult.Healthy("Elasticsearch is reachable.")
                : HealthCheckResult.Unhealthy($"Elasticsearch ping failed: {response.DebugInformation}");
        }
        catch (System.Exception ex)
        {
            return HealthCheckResult.Unhealthy("Elasticsearch is unreachable.", ex);
        }
    }
}
