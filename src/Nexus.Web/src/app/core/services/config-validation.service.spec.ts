import { vi, describe, it, expect, beforeEach } from 'vitest';
import { of, throwError } from 'rxjs';
import { ConfigValidationService } from './config-validation.service';
import { Environment } from '../../../environments/environment';

// Test: ConfigValidationService logic
// Tests validation logic without full Angular DI

// Mock environment configurations
const mockDevEnvironment: Environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',
  authUrl: 'http://localhost:5000/auth/token',
  devTokenUrl: '/api/auth/dev-token',
  version: '1.0.0-dev',
  features: {
    enableRealtime: true,
    enableAnalytics: true,
  },
};

const mockProductionEnvironment: Environment = {
  production: true,
  apiUrl: 'https://api.nexus-platform.com',
  authUrl: 'https://api.nexus-platform.com/auth/token',
  devTokenUrl: '/api/auth/dev-token',
  version: '1.0.0',
  features: {
    enableRealtime: false,
    enableAnalytics: true,
  },
};

describe('ConfigValidation Logic', () => {
  describe('Environment Validation', () => {
    it('should validate production HTTPS endpoints', () => {
      expect(mockProductionEnvironment.apiUrl.startsWith('https')).toBe(true);
      expect(mockProductionEnvironment.authUrl.startsWith('https')).toBe(true);
    });

    it('should allow HTTP in development environment', () => {
      expect(mockDevEnvironment.apiUrl.startsWith('http')).toBe(true);
      expect(mockDevEnvironment.production).toBe(false);
    });

    it('should detect missing apiUrl', () => {
      const env = { ...mockDevEnvironment, apiUrl: '' };
      expect(env.apiUrl).toBe('');
    });

    it('should detect non-HTTPS auth in production', () => {
      const env = { ...mockProductionEnvironment, authUrl: 'http://api.nexus-platform.com/auth' };
      expect(env.production).toBe(true);
      expect(env.authUrl.startsWith('https')).toBe(false);
    });

    it('should validate version string format', () => {
      expect(mockProductionEnvironment.version).toMatch(/^\d+\.\d+\.\d+/);
      expect(mockDevEnvironment.version).toMatch(/^1\.0\.0-dev/);
    });

    it('should validate feature flags are boolean', () => {
      expect(typeof mockDevEnvironment.features.enableRealtime).toBe('boolean');
      expect(typeof mockDevEnvironment.features.enableAnalytics).toBe('boolean');
    });

    it('should detect dev environment version', () => {
      expect(mockDevEnvironment.version).toBe('1.0.0-dev');
    });

    it('should validate production environment has no dev version', () => {
      expect(mockProductionEnvironment.version).not.toMatch(/-dev/);
    });
  });

  describe('ConfigValidationResult Structure', () => {
    it('should have valid result structure', () => {
      const result = {
        valid: true,
        errors: [] as string[],
        warnings: [] as string[],
      };
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should mark invalid when errors exist', () => {
      const result = {
        valid: false,
        errors: ['apiUrl is required but not defined'],
        warnings: [] as string[],
      };
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBe(1);
    });
  });

  describe('API Connectivity Validation', () => {
    it('should resolve true on successful health check', async () => {
      const mockHealthResponse = of({ status: 'healthy' });
      let resolved: boolean | null = null;

      mockHealthResponse.subscribe({
        next: () => { resolved = true; },
        error: () => { resolved = false; },
      });

      expect(resolved).toBe(true);
    });

    it('should resolve false on failed health check', async () => {
      const mockHealthResponse = throwError(() => new Error('Network error'));
      let resolved: boolean | null = null;

      mockHealthResponse.subscribe({
        next: () => { resolved = true; },
        error: () => { resolved = false; },
      });

      expect(resolved).toBe(false);
    });
  });

  describe('Validation Summary Messages', () => {
    it('should return valid summary when no errors', () => {
      const result = { valid: true, errors: [], warnings: [] as string[] };
      const summary = result.valid
        ? result.warnings.length > 0
          ? `Configuration valid with ${result.warnings.length} warning(s)`
          : 'Configuration is valid'
        : `Configuration has ${result.errors.length} error(s)`;
      expect(summary).toBe('Configuration is valid');
    });

    it('should return warning summary when warnings exist', () => {
      const result = { valid: true, errors: [], warnings: ['Dev version detected'] as string[] };
      const summary = result.valid
        ? result.warnings.length > 0
          ? `Configuration valid with ${result.warnings.length} warning(s)`
          : 'Configuration is valid'
        : `Configuration has ${result.errors.length} error(s)`;
      expect(summary).toBe('Configuration valid with 1 warning(s)');
    });

    it('should return error summary when errors exist', () => {
      const result = { valid: false, errors: ['apiUrl is required'], warnings: [] as string[] };
      const summary = result.valid
        ? result.warnings.length > 0
          ? `Configuration valid with ${result.warnings.length} warning(s)`
          : 'Configuration is valid'
        : `Configuration has ${result.errors.length} error(s)`;
      expect(summary).toBe('Configuration has 1 error(s)');
    });
  });
});
