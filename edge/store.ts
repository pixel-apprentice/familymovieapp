import { sign, type SigningConfig } from './crypto';
import { HttpError } from './http';
export interface Versioned<T> { data: T; version: string }
export interface Store {
  get<T>(path: string): Promise<Versioned<T> | null>;
  set<T>(path: string, data: T, version?: string): Promise<void>;
  list<T>(collection: string): Promise<Array<Versioned<T> & { id: string }>>;
}
type Field = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; nullValue?: null; arrayValue?: { values: Field[] }; mapValue?: { fields: Record<string, Field> } };
function encode(value: unknown): Field {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encode(entry)])) } };
}
function decode(field: Field): unknown {
  if ('stringValue' in field) return field.stringValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return field.doubleValue;
  if ('booleanValue' in field) return field.booleanValue;
  if (field.arrayValue) return (field.arrayValue.values || []).map(decode);
  if (field.mapValue) return Object.fromEntries(Object.entries(field.mapValue.fields || {}).map(([key, value]) => [key, decode(value)]));
  return null;
}
// Request-independent OAuth credentials, never browser identity or cookies.
const oauthCache = new Map<string, { value: string; expires: number }>();
export async function googleAccess(config: SigningConfig) {
  const cacheKey = `${config.GOOGLE_CLIENT_EMAIL}:${config.GOOGLE_PRIVATE_KEY_ID}`;
  const cached = oauthCache.get(cacheKey); if (cached && cached.expires > Date.now() + 60000) return cached.value;
  const now = Math.floor(Date.now() / 1000);
  const assertion = await sign({ iss: config.GOOGLE_CLIENT_EMAIL, scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }, config);
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new HttpError(503, 'Identity service is unavailable.');
  const data = await response.json() as { access_token: string; expires_in: number };
  if (!data.access_token || !Number.isFinite(data.expires_in)) throw new HttpError(503, 'Identity service is unavailable.');
  oauthCache.set(cacheKey, { value: data.access_token, expires: Date.now() + data.expires_in * 1000 });
  return data.access_token;
}
export class FirestoreStore implements Store {
  private root: string;
  constructor(private config: SigningConfig) {
    if (!/^[a-z][a-z0-9-]{4,62}$/.test(config.GOOGLE_PROJECT_ID)) throw new HttpError(503, 'Database is not configured.');
    this.root = `https://firestore.googleapis.com/v1/projects/${config.GOOGLE_PROJECT_ID}/databases/movienight/documents`;
  }
  private async request(url: string, init: RequestInit = {}) {
    return fetch(url, { ...init, headers: { Authorization: `Bearer ${await googleAccess(this.config)}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000) });
  }
  async get<T>(path: string): Promise<Versioned<T> | null> {
    const response = await this.request(`${this.root}/${path}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new HttpError(503, 'Device storage is unavailable.');
    const doc = await response.json() as { fields: Record<string, Field>; updateTime: string };
    return { data: decode({ mapValue: { fields: doc.fields } }) as T, version: doc.updateTime };
  }
  async set<T>(path: string, data: T, version?: string) {
    const name = this.root.slice('https://firestore.googleapis.com/v1/'.length) + '/' + path;
    const response = await this.request(this.root + ':commit', { method: 'POST', body: JSON.stringify({ writes: [{ update: { name, fields: encode(data).mapValue!.fields }, ...(version ? { currentDocument: version === 'new' ? { exists: false } : { updateTime: version } } : {}) }] }) });
    if ([409, 412].includes(response.status)) throw new HttpError(409, 'State changed. Please retry.');
    if (!response.ok) throw new HttpError(503, 'Device storage could not be updated.');
  }
  async list<T>(collection: string) {
    const result: Array<Versioned<T> & { id: string }> = []; let next = '';
    do {
      const response = await this.request(`${this.root}/${collection}?pageSize=100${next ? '&pageToken=' + encodeURIComponent(next) : ''}`);
      if (!response.ok) throw new HttpError(503, 'Device list is unavailable.');
      const page = await response.json() as { documents?: Array<{ name: string; fields: Record<string, Field>; updateTime: string }>; nextPageToken?: string };
      for (const doc of page.documents || []) result.push({ id: doc.name.split('/').pop()!, data: decode({ mapValue: { fields: doc.fields } }) as T, version: doc.updateTime });
      next = page.nextPageToken || '';
    } while (next);
    return result;
  }
}
export async function disableIdentity(uid: string, config: SigningConfig) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${config.GOOGLE_PROJECT_ID}/accounts:update`, { method: 'POST', headers: { Authorization: `Bearer ${await googleAccess(config)}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: uid, disableUser: true, validSince: String(Math.floor(Date.now() / 1000)) }), signal: AbortSignal.timeout(15000) });
  // A device that never exchanged its custom token may have no Auth account.
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    if (data?.error?.message === 'USER_NOT_FOUND') {
      // Create it disabled, so an outstanding custom token cannot create it later.
      const created = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${config.GOOGLE_PROJECT_ID}/accounts:batchCreate`, { method: 'POST', headers: { Authorization: `Bearer ${await googleAccess(config)}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ users: [{ localId: uid, disabled: true }] }), signal: AbortSignal.timeout(15000) });
      const result = await created.json().catch(() => null) as { error?: unknown[] } | null;
      if (created.ok && result && !result.error?.length) return;
    }
    throw new HttpError(503, 'Firebase revocation is pending. Retry this device.');
  }
}
