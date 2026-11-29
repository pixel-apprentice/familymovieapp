import { accessIdentity, customToken, equal, hash, random } from './crypto';
import { body, cookie, HttpError, json, sameOrigin, setCookie } from './http';
import { disableIdentity, FirestoreStore, type Store, type Versioned } from './store';

export interface Env extends Cloudflare.Env { ASSETS: Fetcher }
export interface Device {
  uid: string; hash: string; previousHash?: string; previousUntil?: number; salt?: string;
  createdAt: number; rotatedAt: number; lastSeen: number; remember: boolean; expiresAt?: number;
  method: string; label: string; revoked: boolean; pendingFirebaseRevoke?: boolean;
}
interface Flow { hash: string; createdAt: number; remember: boolean; owner: boolean; consumed: boolean }
interface Owner { hash: string; expiresAt: number }
export interface Home { ipv4?: string; ipv6?: string; ipv6Subnet?: string | null; paused: boolean; updatedAt?: number }
export interface Dependencies {
  store: Store;
  mint(uid: string, expiresAt?: number): Promise<string>;
  disable(uid: string): Promise<void>;
  identity(request: Request, audience: string): Promise<{ email: string; issuedAt: number }>;
  now(): number;
}
export function dependencies(env: Env): Dependencies {
  return { store: new FirestoreStore(env), mint: (uid, expiresAt) => customToken(uid, env, undefined, expiresAt), disable: uid => disableIdentity(uid, env), identity: (request, audience) => accessIdentity(request, env.ACCESS_ISSUER, audience), now: Date.now };
}
const DEVICE = '__Host-fmn_device';
const FLOW = '__Host-fmn_flow';
const OWNER = '__Host-fmn_owner';
const YEAR = 400 * 24 * 60 * 60;
function credential(request: Request, name: string) {
  const value = cookie(request, name);
  if (!value || !/^[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(value)) throw new HttpError(401, 'This device needs authorization.');
  const [id, secret] = value.split('.'); return { id, secret };
}
export function clientIp(request: Request) {
  const value = request.headers.get('CF-Connecting-IPv6') || request.headers.get('CF-Connecting-IP');
  if (!value || value.length > 64 || value.includes('%') || value.includes('/') || value.includes(',')) throw new HttpError(403, 'Could not verify this network.');
  // URL parsing canonicalizes IPv6, including equivalent zero compression.
  try {
    if (value.includes(':')) return new URL(`https://[${value}]/`).hostname.slice(1, -1);
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(value) || value.split('.').some(v => Number(v) > 255 || (v.length > 1 && v[0] === '0'))) throw new Error();
    return value;
  } catch { throw new HttpError(403, 'Could not verify this network.'); }
}
// A single LAN /64, explicitly approved by the owner; never infer an ISP range.
function ipv6Subnet(ip: string): string | null {
  if (!/^[23][0-9a-f]{0,3}:/i.test(ip)) return null;
  const [left, right] = ip.toLowerCase().split('::');
  const first = left ? left.split(':') : [];
  const last = right ? right.split(':') : [];
  const parts = ip.includes('::') ? [...first, ...Array(8 - first.length - last.length).fill('0'), ...last] : first;
  if (parts.length !== 8 || parts.some(part => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  return parts.slice(0, 4).map(part => parseInt(part, 16).toString(16)).join(':') + '::/64';
}
export function checkConfig(request: Request, env: Env) {
  if (!env.APP_ORIGIN || !env.APP_ORIGIN.startsWith('https://') || new URL(request.url).origin !== env.APP_ORIGIN) throw new HttpError(403, 'Use the approved Movie Night address.');
  if (![env.GOOGLE_PROJECT_ID, env.GOOGLE_CLIENT_EMAIL, env.GOOGLE_PRIVATE_KEY, env.GOOGLE_PRIVATE_KEY_ID, env.OWNER_EMAIL, env.FAMILY_EMAILS, env.ACCESS_ISSUER, env.ACCESS_FAMILY_AUD, env.ACCESS_OWNER_AUD].every(v => typeof v === 'string' && v.trim())) throw new HttpError(503, 'Movie Night sign-in is not configured yet.');
  if (!env.FAMILY_EMAILS.toLowerCase().split(',').map(v => v.trim()).includes(env.OWNER_EMAIL.toLowerCase().trim())) throw new HttpError(503, 'Owner access is not configured.');
}
export async function throttle(deps: Dependencies, scope: string, subject: string, limit: number, period = 60000) {
  const bucket = Math.floor(deps.now() / period);
  const path = '_authRate/' + await hash(`${scope}:${subject}:${bucket}`);
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await deps.store.get<{ count: number }>(path);
    if ((existing?.data.count || 0) >= limit) throw new HttpError(429, 'Please wait before trying again.');
    try { await deps.store.set(path, { count: (existing?.data.count || 0) + 1, expiresAt: (bucket + 2) * period }, existing?.version || 'new'); return; }
    catch (error) { if (!(error instanceof HttpError) || error.status !== 409 || attempt === 3) throw error; }
  }
}
async function newDevice(deps: Dependencies, remember: boolean, method: string) {
  const id = crypto.randomUUID(); const secret = random(); const now = deps.now();
  const device: Device = { uid: 'device_' + id, hash: await hash(secret), createdAt: now, rotatedAt: now, lastSeen: now, remember, method, label: 'Family device', revoked: false, ...(remember ? {} : { expiresAt: now + 12 * 3600000 }) };
  await deps.store.set('_authSessions/' + id, device, 'new');
  return { id, device, cookie: setCookie(DEVICE, `${id}.${secret}`, remember ? YEAR : undefined) };
}
export async function activeDevice(request: Request, deps: Dependencies) {
  const { id, secret } = credential(request, DEVICE);
  const entry = await deps.store.get<Device>('_authSessions/' + id);
  if (!entry || entry.data.revoked || (entry.data.expiresAt && entry.data.expiresAt <= deps.now())) throw new HttpError(401, 'This device is no longer authorized.');
  const digest = await hash(secret);
  const current = equal(digest, entry.data.hash);
  const previous = entry.data.previousHash && entry.data.previousUntil! > deps.now() && equal(digest, entry.data.previousHash);
  if (!current && !previous) throw new HttpError(401, 'This device needs authorization.');
  return { id, secret, entry, previous: Boolean(previous && !current) };
}
async function renew(request: Request, deps: Dependencies) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const active = await activeDevice(request, deps); const device = active.entry.data;
    let secret = active.secret;
    if (active.previous) secret = await hash(`fmn-rotation:${secret}:${device.salt}`);
    if (!active.previous && deps.now() - device.rotatedAt >= 24 * 3600000) {
      const salt = random(); secret = await hash(`fmn-rotation:${secret}:${salt}`);
      try {
        await deps.store.set('_authSessions/' + active.id, { ...device, hash: await hash(secret), previousHash: device.hash, previousUntil: deps.now() + 120000, salt, rotatedAt: deps.now(), lastSeen: deps.now() }, active.entry.version);
      } catch (error) { if (error instanceof HttpError && error.status === 409 && attempt < 3) continue; throw error; }
    } else if (deps.now() - device.lastSeen > 3600000) {
      try { await deps.store.set('_authSessions/' + active.id, { ...device, lastSeen: deps.now() }, active.entry.version); }
      catch (error) { if (error instanceof HttpError && error.status === 409 && attempt < 3) continue; throw error; }
    }
    return { id: active.id, device, cookie: setCookie(DEVICE, `${active.id}.${secret}`, device.remember ? YEAR : undefined) };
  }
  throw new HttpError(409, 'Please retry sign-in.');
}
async function owner(request: Request, deps: Dependencies) {
  let ownerCredential;
  try { ownerCredential = credential(request, OWNER); }
  catch { throw new HttpError(403, 'Verify the owner email to manage devices.'); }
  const { id, secret } = ownerCredential;
  const entry = await deps.store.get<Owner>('_authOwner/' + id);
  if (!entry || entry.data.expiresAt <= deps.now() || !equal(entry.data.hash, await hash(secret))) throw new HttpError(403, 'Verify the owner email to manage devices.');
}
async function audit(deps: Dependencies, action: string, details: Record<string, unknown>) {
  await deps.store.set('_authAudit/' + crypto.randomUUID(), { action, time: deps.now(), ...details }, 'new');
}
async function revoke(id: string, entry: Versioned<Device>, deps: Dependencies) {
  const path = '_authSessions/' + id;
  await deps.store.set(path, { ...entry.data, revoked: true, pendingFirebaseRevoke: true }, entry.version);
  try {
    await deps.disable(entry.data.uid);
    const latest = await deps.store.get<Device>(path);
    if (latest) await deps.store.set(path, { ...latest.data, revoked: true, pendingFirebaseRevoke: false }, latest.version);
    return { id, firebase: 'complete' };
  } catch { return { id, firebase: 'pending', message: 'Edge access is blocked. Retry to complete Firebase revocation.' }; }
}
export async function authRoute(request: Request, env: Env, deps: Dependencies): Promise<Response | null> {
  const url = new URL(request.url); const path = url.pathname;
  if (!path.startsWith('/auth/') && !path.startsWith('/api/admin/')) return null;
  if (request.method === 'POST') sameOrigin(request, env.APP_ORIGIN);
  const now = deps.now();
  if ((path === '/auth/bootstrap' || path === '/auth/enroll/home') && request.method === 'POST') {
    const ip = clientIp(request); await throttle(deps, 'bootstrap', ip, 60);
    let device;
    if (cookie(request, DEVICE) && path === '/auth/bootstrap') device = await renew(request, deps);
    else {
      const home = await deps.store.get<Home>('_authConfig/home');
      if (!home || home.data.paused || (home.data.ipv4 !== ip && home.data.ipv6 !== ip && (!home.data.ipv6Subnet || home.data.ipv6Subnet !== ipv6Subnet(ip)))) return json({ authorized: false }, 401);
      await throttle(deps, 'enroll', ip, 12, 3600000);
      device = await newDevice(deps, true, 'home');
      await audit(deps, 'home-enrollment', { deviceId: device.id });
    }
    return json({ authorized: true, customToken: await deps.mint(device.device.uid, device.device.expiresAt), deviceId: device.id }, 200, [device.cookie]);
  }
  if (path === '/auth/status' && request.method === 'POST') {
    const device = await renew(request, deps);
    return json({ authorized: true, deviceId: device.id }, 200, [device.cookie]);
  }
  if ((path === '/auth/email/start' || path === '/auth/owner/start') && request.method === 'POST') {
    await throttle(deps, 'email', clientIp(request), 15);
    const input = await body(request); const id = crypto.randomUUID(); const secret = random(); const isOwner = path.includes('/owner/');
    await deps.store.set<Flow>('_authFlows/' + id, { hash: await hash(secret), createdAt: now, owner: isOwner, remember: input.remember === true, consumed: false }, 'new');
    return json({ url: isOwner ? '/auth/owner/complete' : '/auth/email/complete' }, 200, [setCookie(FLOW, `${id}.${secret}`, 600)]);
  }
  if ((path === '/auth/email/complete' || path === '/auth/owner/complete') && request.method === 'GET') {
    const { id, secret } = credential(request, FLOW); const flow = await deps.store.get<Flow>('_authFlows/' + id);
    const isOwner = path.includes('/owner/');
    if (!flow || flow.data.consumed || flow.data.createdAt + 600000 <= now || flow.data.owner !== isOwner || !equal(flow.data.hash, await hash(secret))) throw new HttpError(403, 'Sign-in has expired. Please start again.');
    const identity = await deps.identity(request, isOwner ? env.ACCESS_OWNER_AUD : env.ACCESS_FAMILY_AUD);
    const allowed = env.FAMILY_EMAILS.toLowerCase().split(',').map(v => v.trim());
    if (!allowed.includes(identity.email) || (isOwner && (identity.email !== env.OWNER_EMAIL.toLowerCase().trim() || identity.issuedAt < flow.data.createdAt - 60000 || identity.issuedAt > now + 60000))) throw new HttpError(403, 'This email cannot authorize that action.');
    await deps.store.set('_authFlows/' + id, { ...flow.data, consumed: true }, flow.version);
    const cookies = [setCookie(FLOW, '', 0)];
    if (isOwner) {
      const ownerId = crypto.randomUUID(); const ownerSecret = random();
      await deps.store.set<Owner>('_authOwner/' + ownerId, { hash: await hash(ownerSecret), expiresAt: now + 600000 }, 'new');
      cookies.push(setCookie(OWNER, `${ownerId}.${ownerSecret}`, 600));
    }
    // Owner recovery remains available without a valid family-device cookie.
    let hasDevice = false; try { await activeDevice(request, deps); hasDevice = true; } catch { /* new verified enrollment */ }
    if (!hasDevice) { const device = await newDevice(deps, flow.data.remember || isOwner, 'email'); cookies.push(device.cookie); await audit(deps, 'email-enrollment', { deviceId: device.id }); }
    const response = json({ success: true }, 303, cookies); response.headers.set('Location', isOwner ? '/stats' : '/'); return response;
  }
  if (path === '/auth/logout' && request.method === 'POST') {
    const device = await activeDevice(request, deps); const result = await revoke(device.id, device.entry, deps);
    return json(result, 200, [setCookie(DEVICE, '', 0), setCookie(OWNER, '', 0)]);
  }
  if (path.startsWith('/api/admin/')) {
    await owner(request, deps);
    await throttle(deps, 'admin', clientIp(request), 60);
    if (path === '/api/admin/devices' && request.method === 'GET') {
      const [devices, home] = await Promise.all([deps.store.list<Device>('_authSessions'), deps.store.get<Home>('_authConfig/home')]);
      return json({ devices: devices.map(d => ({ id: d.id, label: d.data.label, createdAt: d.data.createdAt, lastSeen: d.data.lastSeen, method: d.data.method, revoked: d.data.revoked, pendingFirebaseRevoke: d.data.pendingFirebaseRevoke || false })), home: home?.data || { paused: true }, currentIp: clientIp(request) });
    }
    if (path === '/api/admin/home-network/current' && request.method === 'POST') {
      const input = await body(request);
      const ip = clientIp(request); const entry = await deps.store.get<Home>('_authConfig/home');
      const home: Home = { ...(entry?.data || { paused: true }), [ip.includes(':') ? 'ipv6' : 'ipv4']: ip, updatedAt: now };
      if (ip.includes(':')) home.ipv6Subnet = input.trustIpv6Subnet === true ? ipv6Subnet(ip) : null;
      await deps.store.set('_authConfig/home', home, entry?.version || 'new');
      await audit(deps, 'home-address-set', { address: ip }); return json({ home });
    }
    if (path === '/api/admin/home-network/pause' && request.method === 'POST') {
      const input = await body(request); if (typeof input.paused !== 'boolean') throw new HttpError(400, 'Choose whether enrollment is paused.');
      const entry = await deps.store.get<Home>('_authConfig/home'); const home = { ...(entry?.data || {}), paused: input.paused, updatedAt: now };
      await deps.store.set('_authConfig/home', home, entry?.version || 'new'); await audit(deps, 'home-enrollment-pause', { paused: input.paused }); return json({ home });
    }
    if (path === '/api/admin/devices/revoke' && request.method === 'POST') {
      const input = await body(request); const id = String(input.id || '');
      if (id !== 'all' && !/^[a-f0-9-]{36}$/.test(id)) throw new HttpError(400, 'Select a device.');
      const devices = id === 'all' ? await deps.store.list<Device>('_authSessions') : [{ ...(await deps.store.get<Device>('_authSessions/' + id) || (() => { throw new HttpError(404, 'Device not found.'); })()), id }];
      const results = [];
      for (const device of devices) { if (!device.data.revoked || device.data.pendingFirebaseRevoke) results.push(await revoke(device.id, device, deps)); }
      await audit(deps, 'device-revocation', { target: id, pending: results.filter(r => r.firebase === 'pending').length });
      return json({ results, firestoreWindow: 'Existing Firebase ID tokens may work until expiry (about one hour after successful Firebase revocation).' });
    }
    if (path === '/api/admin/devices/label' && request.method === 'POST') {
      const input = await body(request); if (typeof input.id !== 'string' || !/^[a-f0-9-]{36}$/.test(input.id) || typeof input.label !== 'string' || !input.label.trim() || input.label.length > 80) throw new HttpError(400, 'Choose a device and a short label.');
      const entry = await deps.store.get<Device>('_authSessions/' + input.id); if (!entry) throw new HttpError(404, 'Device not found.');
      await deps.store.set('_authSessions/' + input.id, { ...entry.data, label: input.label.trim() }, entry.version); return json({ success: true });
    }
  }
  throw new HttpError(404, 'Endpoint not found.');
}
