import { Injectable, signal, computed } from '@angular/core';
import { NotificationConfig } from '../../core/models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _notifications = signal<NotificationWithId[]>([]);
  readonly notifications = this._notifications.asReadonly();
  readonly hasNotifications = computed(() => this._notifications().length > 0);

  private nextId = 0;

  show(config: NotificationConfig): NotificationWithId {
    const notification: NotificationWithId = {
      id: this.nextId++,
      duration: 5000,
      ...config,
    };

    // Add notification
    this._notifications.update((current) => [...current, notification]);

    // Auto-remove after duration
    if (notification.duration && notification.duration > 0) {
      setTimeout(() => {
        this.remove(notification);
      }, notification.duration);
    }

    return notification;
  }

  remove(notification: NotificationWithId): void {
    this._notifications.update((current) =>
      current.filter((n) => n.id !== notification.id)
    );
  }

  clear(): void {
    this._notifications.set([]);
    this.nextId = 0;
  }

  // Convenience methods
  success(title: string, message: string, duration = 3000): NotificationWithId {
    return this.show({ type: 'success', title, message, duration });
  }

  error(title: string, message: string, duration = 7000): NotificationWithId {
    return this.show({ type: 'error', title, message, duration });
  }

  warning(title: string, message: string, duration = 5000): NotificationWithId {
    return this.show({ type: 'warning', title, message, duration });
  }

  info(title: string, message: string, duration = 4000): NotificationWithId {
    return this.show({ type: 'info', title, message, duration });
  }
}

// Extended interface with unique ID
export interface NotificationWithId extends NotificationConfig {
  id: number;
}
