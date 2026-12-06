import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withPreloading, NoPreloading, PreloadAllModules, withHashLocation } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, withInterceptors } from '@angular/common/http';
import { providePrimeNGConfig } from './core/config/prime-ng.config';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { authInterceptorFn } from './core/api/auth.interceptor';
import { demoApiInterceptor } from './core/api/demo.interceptor';
import { environment } from '../environments/environment';

// Demo builds serve the whole API from the in-app mock interceptor, so
// registering it first short-circuits every request before the auth
// interceptor and avoids any network calls to a gateway that does not exist.
const apiInterceptors = environment.demo
  ? [demoApiInterceptor, authInterceptorFn]
  : [authInterceptorFn];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Route preloading: eagerly loads feature modules in background after app loads
    // Analytics and Settings are lazy-loaded; this preloads them in the background
    // Demo builds use hash routing because GitHub Pages cannot rewrite deep
    // paths to index.html; every hash URL still hits the 200-status root.
    provideRouter(
      routes,
      withPreloading(PreloadAllModules),
      ...(environment.demo ? [withHashLocation()] : [])
    ),
    provideHttpClient(
      withInterceptorsFromDi(),
      withInterceptors(apiInterceptors)
    ),
    providePrimeNG({
      ripple: true,
    } as any),
    providePrimeNGConfig(),
  ],
};
