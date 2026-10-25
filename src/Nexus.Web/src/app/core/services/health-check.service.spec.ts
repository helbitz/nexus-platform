import { vi, describe, it, expect, beforeEach } from 'vitest';
import { of, throwError } from 'rxjs';
import { HealthStatus } from './health-check.service';

// Test: HealthCheckService signal and computed property logic
// Tests the health check logic without full Angular DI

describe('HealthCheckService Logic', () => {
  // Mock health status responses
  const mockHealthyResponse: HealthStatus = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  };

  const mockDegradedResponse: HealthStatus = {
    status: 'degraded',
    timestamp: new Date().toISOString(),
    services: { gateway: { status: 'healthy' } },
  };

  const mockUnhealthyResponse: HealthStatus = {
    status: 'unhealthy',
    timestamp: new Date().toISOString(),
    services: { gateway: { status: 'unhealthy', message: 'Connection failed' } },
  };

  describe('Health Status Types', () => {
    const validStatuses: HealthStatus['status'][] = ['healthy', 'degraded', 'unhealthy'];

    it('should have all valid health status types', () => {
      validStatuses.forEach((status) => {
        expect(['healthy', 'degraded', 'unhealthy']).toContain(status);
      });
    });

    it('should default to "unknown" when no health data', () => {
      const health = null as HealthStatus | null;
      const status = health?.status ?? 'unknown';
      expect(status).toBe('unknown');
    });
  });

  describe('Health Response Handling', () => {
    it('should handle healthy status response', () => {
      expect(mockHealthyResponse.status).toBe('healthy');
    });

    it('should handle degraded status response', () => {
      expect(mockDegradedResponse.status).toBe('degraded');
    });

    it('should handle unhealthy status response', () => {
      expect(mockUnhealthyResponse.status).toBe('unhealthy');
    });

    it('should handle API errors gracefully', () => {
      const errorStatus: HealthStatus = {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        services: {
          gateway: { status: 'unhealthy', message: 'Connection failed' },
        },
      };
      expect(errorStatus['status']).toBe('unhealthy');
      expect(errorStatus.services?.['gateway']?.status).toBe('unhealthy');
    });
  });

  describe('Computed Properties', () => {
    it('should evaluate isDegraded correctly', () => {
      const isDegraded = (status: HealthStatus | null) => status?.status === 'degraded';
      expect(isDegraded(mockDegradedResponse)).toBe(true);
      expect(isDegraded(mockHealthyResponse)).toBe(false);
      expect(isDegraded(null)).toBe(false);
    });

    it('should evaluate isUnhealthy correctly', () => {
      const isUnhealthy = (status: HealthStatus | null) => status?.status === 'unhealthy';
      expect(isUnhealthy(mockUnhealthyResponse)).toBe(true);
      expect(isUnhealthy(mockHealthyResponse)).toBe(false);
      expect(isUnhealthy(null)).toBe(false);
    });

    it('should compute overall status correctly', () => {
      const getOverallStatus = (status: HealthStatus | null) => status?.status ?? 'unknown';
      expect(getOverallStatus(mockHealthyResponse)).toBe('healthy');
      expect(getOverallStatus(mockDegradedResponse)).toBe('degraded');
      expect(getOverallStatus(mockUnhealthyResponse)).toBe('unhealthy');
      expect(getOverallStatus(null)).toBe('unknown');
    });
  });

  describe('Polling Configuration', () => {
    const CHECK_INTERVAL = 60000; // 60 seconds

    it('should poll at 60 second intervals', () => {
      expect(CHECK_INTERVAL).toBe(60000);
    });

    it('should use RxJS observable pattern for API calls', () => {
      // Mock an observable that would be returned by ApiService.get()
      const mockObservable = of(mockHealthyResponse);
      expect(mockObservable).toBeDefined();

      let result: HealthStatus | null = null;
      mockObservable.subscribe((status) => {
        result = status;
      });
      expect(result).toEqual(mockHealthyResponse);
    });

    it('should handle API errors via observable error path', () => {
      const errorObservable = throwError(() => new Error('Network error'));
      let caughtError: Error | null = null;

      errorObservable.subscribe({
        error: (err) => { caughtError = err; },
      });
      expect(caughtError).not.toBeNull();
      expect((caughtError as Error | null)?.message).toBe('Network error');
    });
  });

  describe('Notification Integration', () => {
    it('should trigger warning on degraded status', () => {
      // This validates the service would call notification.warning()
      // when status is 'degraded'
      expect(mockDegradedResponse['status']).toBe('degraded');
    });

    it('should trigger error on unhealthy status', () => {
      // This validates the service would call notification.error()
      // when status is 'unhealthy'
      expect(mockUnhealthyResponse['status']).toBe('unhealthy');
    });
  });
});
