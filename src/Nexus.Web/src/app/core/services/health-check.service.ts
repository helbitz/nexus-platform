import { Injectable, signal, inject, computed, OnInit } from '@angular/core';
import { ApiService } from '../api/api.service';
import { NotificationService } from '../../shared/services/notification.service';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  services?: Record<string, { status: 'healthy' | 'unhealthy'; message?: string }>;
  uptime?: string;
  version?: string;
}

@Injectable({ providedIn: 'root' })
export class HealthCheckService implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  private _health = signal<HealthStatus | null>(null);
  private _isChecking = signal(false);
  private _lastCheck = signal<Date | null>(null);

  readonly health = this._health.asReadonly();
  readonly isChecking = this._isChecking.asReadonly();
  readonly lastCheck = this._lastCheck.asReadonly();

  readonly isHealthy = this._health.asReadonly();
  readonly isDegraded = computed(() => this._health()?.status === 'degraded');
  readonly isUnhealthy = computed(() => this._health()?.status === 'unhealthy');
  readonly overallStatus = computed(() => this._health()?.status ?? 'unknown');

  private checkInterval: any;

  ngOnInit(): void {
    // Initial health check after short delay
    setTimeout(() => this.checkHealth(), 1000);
    // Periodic check every 60 seconds
    this.checkInterval = setInterval(() => this.checkHealth(), 60000);
  }

  checkHealth(): void {
    this._isChecking.set(true);
    this._lastCheck.set(new Date());

    this.api.get<HealthStatus>('/health').subscribe({
      next: (status) => {
        this._health.set({
          ...status,
          status: status.status || 'healthy',
        });
        this._isChecking.set(false);

        // Notify if degraded or unhealthy
        if (status.status === 'degraded') {
          this.notification.warning(
            'System Degraded',
            'Some services may be experiencing issues'
          );
        } else if (status.status === 'unhealthy') {
          this.notification.error(
            'System Unhealthy',
            'Backend services are unavailable. Please refresh or try again later.'
          );
        }
      },
      error: (error) => {
        this._health.set({
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          services: {
            gateway: { status: 'unhealthy', message: 'Connection failed' },
          },
        });
        this._isChecking.set(false);

        this.notification.error(
          'Connection Error',
          'Unable to reach backend services. Please check your connection.'
        );
      },
    });
  }

  stopHealthChecks(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
  }
}
