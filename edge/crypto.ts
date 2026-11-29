import { createRemoteJWKSet, jwtVerify } from 'jose';
import { HttpError } from './http';
export const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
export async function hash(value: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), n => n.toString(16).padStart(2, '0')).join('');
}
export function equal(a: string, b: string) {
  // Fixed-size digests only; do not compare credential strings directly.
  if (a.length !== 64 || b.length !== 64) return false;
  let difference = 0; for (let i = 0; i < 64; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
export interface SigningConfig { GOOGLE_CLIENT_EMAIL: string; GOOGLE_PRIVATE_KEY: string; GOOGLE_PRIVATE_KEY_ID: string; GOOGLE_PROJECT_ID: string }
export async function sign(payload: Record<string, unknown>, config: SigningConfig) {
  const pem = config.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), c => c.charCodeAt(0)), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const part = (data: unknown) => encode(new TextEncoder().encode(JSON.stringify(data)));
  const input = `${part({ alg: 'RS256', typ: 'JWT', kid: config.GOOGLE_PRIVATE_KEY_ID })}.${part(payload)}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input));
  return `${input}.${encode(new Uint8Array(signature))}`;
}
export function customToken(uid: string, config: SigningConfig, now = Math.floor(Date.now() / 1000), expiresAt = 0) {
  return sign({ iss: config.GOOGLE_CLIENT_EMAIL, sub: config.GOOGLE_CLIENT_EMAIL, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 300, uid, claims: { family_device: true, family_device_expires_at: expiresAt } }, config);
}
const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export async function accessIdentity(request: Request, issuer: string, audience: string) {
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience) throw new HttpError(503, 'Email verification is not configured.');
  let keys = keySets.get(issuer);
  if (!keys) { keys = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs')); keySets.set(issuer, keys); }
  try {
    const assertion = request.headers.get('Cf-Access-Jwt-Assertion'); if (!assertion) throw new Error();
    const { payload } = await jwtVerify(assertion, keys, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'sub', 'email'] });
    if (typeof payload.email !== 'string' || typeof payload.iat !== 'number') throw new Error();
    return { email: payload.email.toLowerCase(), issuedAt: payload.iat * 1000 };
  } catch { throw new HttpError(403, 'Email verification failed. Please start again.'); }
}
