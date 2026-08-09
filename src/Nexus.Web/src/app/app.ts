import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/auth/auth.service';
import { NotificationService, NotificationWithId } from './shared/services/notification.service';
import { LoadingService } from './shared/services/loading.service';
import { KeyboardService } from './core/services/keyboard.service';
import { HealthCheckService } from './core/services/health-check.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule],
  template: `
    <!-- Loading overlay -->
    <div class="loading-overlay" *ngIf="isLoading()" role="status" aria-live="polite">
      <div class="spinner-container">
        <i class="pi pi-spin pi-spinner" style="font-size: 2rem; color: #8b5cf6;" aria-hidden="true"></i>
        <span class="loading-text">Loading Nexus Platform...</span>
      </div>
    </div>

    <!-- Router outlet replaces the old inline content -->
    <main role="main" id="main-content">
      <router-outlet />
    </main>

    <!-- Notification container -->
    <div class="notification-global-container" role="alert" aria-live="assertive" aria-atomic="true">
      <div class="notification-toast" 
           *ngFor="let n of notifications()"
           [class.type-success]="n.type === 'success'"
           [class.type-error]="n.type === 'error'"
           [class.type-warning]="n.type === 'warning'"
           [class.type-info]="n.type === 'info'"
           role="status">
        <div class="toast-icon">
          <i class="pi" [ngClass]="getIconForType(n.type)" aria-hidden="true"></i>
        </div>
        <div class="toast-content">
          <strong class="toast-title">{{ n.title }}</strong>
          <p class="toast-message">{{ n.message }}</p>
        </div>
        <button class="toast-close" (click)="removeNotification(n)" [attr.aria-label]="'Close ' + n.title">
          <i class="pi pi-times" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  `,
  styleUrls: ['./app.scss'],
})
export class App implements OnInit {
  isLoading = computed(() => this.loadingService.isLoading());
  notifications = computed(() => this.notification.notifications());
  systemStatus = computed(() => this.healthService.overallStatus());

  constructor(
    private readonly auth: AuthService,
    private readonly notification: NotificationService,
    private readonly loadingService: LoadingService,
    private readonly keyboard: KeyboardService,
    private readonly healthService: HealthCheckService
  ) {}

  ngOnInit(): void {
    this.keyboard.setupGlobalShortcuts();
    // Trigger initial health check
    this.healthService.checkHealth();
  }

  removeNotification(notification: NotificationWithId): void {
    this.notification.remove(notification);
  }

  getIconForType(type: string): string {
    switch (type) {
      case 'success': return 'pi pi-check-circle';
      case 'info': return 'pi pi-info-circle';
      case 'warning': return 'pi pi-exclamation-triangle';
      case 'error': return 'pi pi-times-circle';
      default: return 'pi pi-info-circle';
    }
  }
}
