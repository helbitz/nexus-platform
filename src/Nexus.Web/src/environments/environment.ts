// Environment Configuration
export interface Environment {
  production: boolean;
  /**
   * Static demo mode: the API is served entirely by the in-app mock
   * interceptor, so the SPA can be hosted on any static host (GitHub Pages).
   */
  demo?: boolean;
  // Empty string means same-origin: API calls go to the gateway that serves
  // the SPA (dev uses proxy.conf.json, Docker serves wwwroot from the gateway).
  apiUrl: string;
  authUrl: string;
  version: string;
  features: {
    enableRealtime: boolean;
    enableAnalytics: boolean;
  };
}

export const environment: Environment = {
  production: false,
  apiUrl: '',
  authUrl: '/auth/token',
  version: '1.0.0-dev',
  features: {
    enableRealtime: true,
    enableAnalytics: true,
  },
};
