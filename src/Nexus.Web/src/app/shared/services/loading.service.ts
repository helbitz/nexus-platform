import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly _loading = signal(false);
  private readonly _loadingCount = signal(0);
  readonly isLoading = this._loading.asReadonly();

  show(): void {
    this._loadingCount.update((n) => n + 1);
    this._loading.set(true);
  }

  hide(): void {
    this._loadingCount.update((n) => {
      const next = n - 1;
      if (next <= 0) {
        this._loading.set(false);
        return 0;
      }
      return next;
    });
  }

  clear(): void {
    this._loadingCount.set(0);
    this._loading.set(false);
  }
}
