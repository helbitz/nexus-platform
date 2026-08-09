// Environment Configuration
export interface Environment {
  production: boolean;
  apiUrl: string;
  authUrl: string;
  devTokenUrl?: string;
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
  devTokenUrl: '/api/auth/dev-token',
  version: '1.0.0-dev',
  features: {
    enableRealtime: true,
    enableAnalytics: true,
  },
};
