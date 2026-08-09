import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withPreloading, NoPreloading, PreloadAllModules } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, withInterceptors } from '@angular/common/http';
import { providePrimeNGConfig } from './core/config/prime-ng.config';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { authInterceptorFn } from './core/api/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Route preloading: eagerly loads feature modules in background after app loads
    // Analytics and Settings are lazy-loaded; this preloads them in the background
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(
      withInterceptorsFromDi(),
      withInterceptors([authInterceptorFn])
    ),
    providePrimeNG({
      ripple: true,
    } as any),
    providePrimeNGConfig(),
  ],
};
