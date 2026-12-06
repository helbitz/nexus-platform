// Environment Configuration (Static Demo)
// Used by the `demo` build configuration. The real gateway is unavailable on
// static hosts such as GitHub Pages, so every API call is served by the
// in-app demo interceptor with realistic mock data.
//
// NOTE: this file is a fileReplacement target for environments/environment.ts,
// so it must not import from './environment' (that would resolve to itself).
export const environment = {
  // Keep false so production-only config validation does not flag the mock
  // auth URL (a static demo has no server-side JWT issuer).
  production: false,
  demo: true,
  apiUrl: '',
  authUrl: '/auth/token',
  version: '1.0.0-demo',
  features: {
    enableRealtime: false,
    enableAnalytics: true,
  },
};
