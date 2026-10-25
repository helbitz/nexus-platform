import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ApiService } from '../api/api.service';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

@Injectable({ providedIn: 'root' })
export class ConfigValidationService {
  private readonly api = inject(ApiService);
  private readonly _validationResult = this.validateConfig();

  readonly validationResult = this._validationResult;

  private validateConfig(): ConfigValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate apiUrl. An empty apiUrl is valid and intentional: the SPA is
    // served same-origin from the gateway and uses relative /catalog, /orders…
    // paths (see environment.apiUrl).
    if (environment.apiUrl && !environment.apiUrl.startsWith('http')) {
      errors.push('apiUrl must be a valid HTTP(S) URL or empty for same-origin mode');
    }

    // Validate authUrl
    if (environment.production && !environment.authUrl?.startsWith('https')) {
      errors.push('authUrl must use HTTPS in production');
    }

    // Validate version format
    if (environment.version === '1.0.0-dev') {
      warnings.push('Using development version');
    }

    // Validate feature flags
    if (environment.features?.enableRealtime && !environment.production) {
      warnings.push('Real-time features are enabled in non-production environment');
    }

    // Validate API endpoints availability (production only)
    if (environment.production) {
      // This will be checked at runtime by the health check service
      warnings.push('API endpoint validation will be performed at runtime');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // Validate runtime API connectivity
  validateApiConnectivity(): Promise<boolean> {
    return new Promise((resolve) => {
      this.api.get('/health').subscribe({
        next: () => resolve(true),
        error: () => resolve(false),
      });
    });
  }

  getValidationSummary(): string {
    const result = this._validationResult;
    if (result.valid) {
      if (result.warnings.length > 0) {
        return `Configuration valid with ${result.warnings.length} warning(s)`;
      }
      return 'Configuration is valid';
    }
    return `Configuration has ${result.errors.length} error(s)`;
  }
}
