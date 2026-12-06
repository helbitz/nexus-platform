// Demo-only JWT helper. The token is unsigned and exists solely to satisfy the
// client-side auth guard on static demo deployments; it never protects real
// data because the demo has no backend.
export const DEMO_USER = 'demo-user';
export const DEMO_TENANT = 'demo-tenant';

function base64UrlEncode(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Builds a decodable, long-lived (30 day) demo token. */
export function createDemoToken(sub: string = DEMO_USER, tenant: string = DEMO_TENANT): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub,
    tenant,
    iat: now,
    exp: now + 60 * 60 * 24 * 30,
    issuer: 'nexus-demo',
  };
  const header = { alg: 'none', typ: 'JWT' };
  return [
    base64UrlEncode(JSON.stringify(header)),
    base64UrlEncode(JSON.stringify(payload)),
    'demo',
  ].join('.');
}
