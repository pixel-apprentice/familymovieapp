import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportPKCS8, exportJWK, SignJWT, jwtVerify } from 'jose';
await build({ entryPoints: ['edge/test-entry.ts'], bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', outfile: '.test-build/edge-test.mjs' });
const { createHandler, HttpError, hash, customToken, clientIp, accessIdentity, providerRequest, FirestoreStore, disableIdentity } = await import('../.test-build/edge-test.mjs');
// No test in this suite may perform real network I/O.
globalThis.fetch = async () => { throw new Error('Unexpected network request in isolated test'); };
class MemoryStore {
  records = new Map(); serial = 0;
  async get(path) { return this.records.has(path) ? structuredClone(this.records.get(path)) : null; }
  async set(path, data, version) {
    const current = this.records.get(path);
    if ((version === 'new' && current) || (version && version !== 'new' && current?.version !== version)) throw new HttpError(409, 'State changed');
    this.records.set(path, { data: structuredClone(data), version: String(++this.serial) });
  }
  async list(collection) { return [...this.records.entries()].filter(([key]) => key.startsWith(collection + '/')).map(([key, value]) => ({ ...structuredClone(value), id: key.split('/')[1] })); }
}
const origin = 'https://movies.test';
const env = { APP_ORIGIN: origin, GOOGLE_PROJECT_ID: 'demo-fmn', GOOGLE_CLIENT_EMAIL: 'signer@demo-fmn.iam.gserviceaccount.com', GOOGLE_PRIVATE_KEY: 'test-only', GOOGLE_PRIVATE_KEY_ID: 'test-key', OWNER_EMAIL: 'owner@example.test', FAMILY_EMAILS: 'owner@example.test,family@example.test', ACCESS_ISSUER: 'https://test.cloudflareaccess.com', ACCESS_FAMILY_AUD: 'family', ACCESS_OWNER_AUD: 'owner', ASSETS: { fetch: async () => new Response('shell') } };
function setup() {
  let time = 1800000000000; let email = 'owner@example.test'; let failing = false; let calls = 0;
  const store = new MemoryStore();
  const deps = { store, now: () => time, mint: async (uid, expiresAt) => { store.lastMint = { uid, expiresAt }; return 'custom-' + uid; }, disable: async () => { if (failing) throw new Error('offline'); }, identity: async () => ({ email, issuedAt: time }) };
  const handler = createHandler(() => deps, async () => { calls++; return Response.json({ success: true }); });
  const request = (path, { method = 'POST', cookies = '', body = {}, headers = {}, config = env } = {}) => handler(new Request(origin + path, { method, headers: { Origin: origin, 'Content-Type': 'application/json', 'X-FMN-Request': '1', 'CF-Connecting-IP': '203.0.113.7', Cookie: cookies, ...headers }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) }), config);
  return { store, deps, request, handler, now: () => time, advance: ms => { time += ms; }, email: value => { email = value; }, fail: value => { failing = value; }, calls: () => calls };
}
function cookies(response) { return response.headers.getSetCookie().map(c => c.split(';')[0]).join('; '); }
async function home(s) { await s.store.set('_authConfig/home', { paused: false, ipv4: '203.0.113.7' }); return s.request('/auth/bootstrap'); }
async function owner(s) {
  const start = await s.request('/auth/owner/start');
  const done = await s.request('/auth/owner/complete', { method: 'GET', cookies: cookies(start) });
  assert.equal(done.status, 303); return cookies(done);
}
test('native RS256 custom token has exact issuer, audience and nested family claim', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const privateKey = await exportPKCS8(keys.privateKey);
  const token = await customToken('device_synthetic', { ...env, GOOGLE_PRIVATE_KEY: privateKey }, Math.floor(Date.now() / 1000));
  const { payload, protectedHeader } = await jwtVerify(token, keys.publicKey, { algorithms: ['RS256'], issuer: env.GOOGLE_CLIENT_EMAIL, audience: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit' });
  assert.equal(protectedHeader.kid, 'test-key'); assert.equal(payload.uid, 'device_synthetic'); assert.equal(payload.claims.family_device, true); assert.equal(payload.exp - payload.iat, 300);
  assert.equal(payload.family_device, undefined); assert.equal(payload.claims.family_device_expires_at, 0);
  const deadline = Date.now() + 12 * 3600000;
  const temporary = await customToken('device_temporary', { ...env, GOOGLE_PRIVATE_KEY: privateKey }, undefined, deadline);
  const verified = await jwtVerify(temporary, keys.publicKey);
  assert.equal(verified.payload.claims.family_device_expires_at, deadline);
});
test('missing runtime secrets and preview origins fail closed', async () => {
  const s = setup(); assert.equal((await s.request('/auth/bootstrap', { config: { ...env, GOOGLE_PRIVATE_KEY: '' } })).status, 503);
  assert.equal((await s.request('/auth/bootstrap', { config: { ...env, APP_ORIGIN: 'https://elsewhere.test' } })).status, 403);
});
test('static assets bypass auth while unknown dynamic routes do not serve the SPA', async () => {
  const s = setup(); assert.equal(await (await s.request('/stats', { method: 'GET' })).text(), 'shell');
  assert.equal((await s.request('/auth/unknown')).status, 404);
});
test('remote devices cannot reach providers or get custom tokens', async () => {
  const s = setup(); assert.equal((await s.request('/auth/bootstrap')).status, 401);
  assert.equal((await s.request('/api/gemini/test', { method: 'GET' })).status, 401); assert.equal(s.calls(), 0);
});
test('home enrollment sets a protected cookie and authenticated API access', async () => {
  const s = setup(); const response = await home(s); assert.equal(response.status, 200);
  assert.match(response.headers.get('Set-Cookie'), /Secure; HttpOnly; SameSite=Lax; Max-Age=/);
  assert.match((await response.json()).customToken, /^custom-device_/);
  const api = await s.request('/api/tmdb/search', { method: 'GET', cookies: cookies(response) }); assert.equal(api.status, 200); assert.equal(s.calls(), 1);
  assert.equal(api.headers.get('Cache-Control'), 'private, no-store');
  const records = await s.store.list('_authSessions'); assert.ok(!JSON.stringify(records).includes(cookies(response).split('.')[1]));
});
test('same-origin JSON/custom header checks reject cross-site enrollment and writes', async () => {
  const s = setup(); await home(s);
  assert.equal((await s.request('/auth/bootstrap', { headers: { Origin: 'https://evil.test' } })).status, 403);
  assert.equal((await s.request('/auth/bootstrap', { headers: { 'X-FMN-Request': '' } })).status, 403);
  assert.equal((await s.request('/auth/bootstrap', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
});
test('malformed cookies do not cause new home enrollment', async () => {
  const s = setup(); await home(s);
  assert.equal((await s.request('/auth/bootstrap', { cookies: '__Host-fmn_device=forged' })).status, 401);
  assert.equal((await s.store.list('_authSessions')).length, 1);
});
test('email flow binds browser state, consumes once and rejects unapproved emails', async () => {
  const s = setup(); const start = await s.request('/auth/email/start', { body: { remember: true } });
  assert.equal((await s.request('/auth/email/complete', { method: 'GET' })).status, 401);
  s.email('outsider@example.test'); assert.equal((await s.request('/auth/email/complete', { method: 'GET', cookies: cookies(start) })).status, 403);
  s.email('family@example.test'); const done = await s.request('/auth/email/complete', { method: 'GET', cookies: cookies(start) }); assert.equal(done.status, 303);
  assert.match(done.headers.get('Set-Cookie'), /__Host-fmn_device=/);
  assert.equal((await s.request('/auth/email/complete', { method: 'GET', cookies: cookies(start) })).status, 403);
});
test('temporary email sessions expire and never get persistent device cookies', async () => {
  const s = setup(); const start = await s.request('/auth/email/start', { body: { remember: false } });
  const done = await s.request('/auth/email/complete', { method: 'GET', cookies: cookies(start) });
  const deviceCookie = done.headers.getSetCookie().find(c => c.startsWith('__Host-fmn_device=')); assert.ok(deviceCookie); assert.ok(!deviceCookie.includes('Max-Age'));
  await s.request('/auth/bootstrap', { cookies: cookies(done) });
  assert.equal(s.store.lastMint.expiresAt, s.now() + 12 * 3600000);
  s.advance(3600000); await s.request('/auth/bootstrap', { cookies: cookies(done) });
  assert.equal(s.store.lastMint.expiresAt, s.now() + 11 * 3600000);
  s.advance(13 * 3600000); assert.equal((await s.request('/auth/status', { cookies: cookies(done) })).status, 401);
});
test('shared-family identity cannot perform owner operations', async () => {
  const s = setup(); const family = await home(s);
  assert.equal((await s.request('/api/admin/home-network/current', { cookies: cookies(family) })).status, 403);
  const start = await s.request('/auth/owner/start'); s.email('family@example.test');
  assert.equal((await s.request('/auth/owner/complete', { method: 'GET', cookies: cookies(start) })).status, 403);
});
test('owner home-IP action uses ingress address, preserves other family and needs no deployment', async () => {
  const s = setup(); const ownerCookies = await owner(s);
  await s.store.set('_authConfig/home', { paused: false, ipv6: '2001:db8::1', ipv4: '198.51.100.2' });
  const result = await s.request('/api/admin/home-network/current', { cookies: ownerCookies, body: { ip: '192.0.2.99' } }); assert.equal(result.status, 200);
  const home = (await s.store.get('_authConfig/home')).data; assert.equal(home.ipv4, '203.0.113.7'); assert.equal(home.ipv6, '2001:db8::1');
  assert.equal((await s.request('/auth/bootstrap', { headers: { 'CF-Connecting-IP': '198.51.100.2' } })).status, 401);
});
test('revocation blocks edge access, reports partial Firebase failures and can retry', async () => {
  const s = setup(); const device = await home(s); const id = (await device.clone().json()).deviceId; const ownerCookies = await owner(s);
  s.fail(true); const pending = await s.request('/api/admin/devices/revoke', { cookies: ownerCookies, body: { id } }); assert.equal((await pending.json()).results[0].firebase, 'pending');
  assert.equal((await s.request('/auth/bootstrap', { cookies: cookies(device) })).status, 401);
  assert.equal((await s.request('/api/gemini/test', { method: 'GET', cookies: cookies(device) })).status, 401);
  s.fail(false); const complete = await s.request('/api/admin/devices/revoke', { cookies: ownerCookies, body: { id } }); assert.equal((await complete.json()).results[0].firebase, 'complete');
});
test('pausing home enrollment stops reenrollment but does not invalidate existing devices', async () => {
  const s = setup(); const device = await home(s); const ownerCookies = await owner(s);
  await s.request('/api/admin/home-network/pause', { cookies: ownerCookies, body: { paused: true } });
  assert.equal((await s.request('/auth/bootstrap')).status, 401);
  assert.equal((await s.request('/auth/bootstrap', { cookies: cookies(device) })).status, 200);
});
test('rotation handles overlapping tabs and rejects the old credential after overlap', async () => {
  const s = setup(); const device = await home(s); const original = cookies(device); s.advance(25 * 3600000);
  const renewed = await Promise.all([s.request('/auth/bootstrap', { cookies: original }), s.request('/auth/bootstrap', { cookies: original })]);
  assert.deepEqual(renewed.map(r => r.status), [200, 200]); assert.equal(cookies(renewed[0]), cookies(renewed[1])); assert.notEqual(cookies(renewed[0]), original);
  s.advance(121000); assert.equal((await s.request('/auth/bootstrap', { cookies: original })).status, 401);
  assert.equal((await s.request('/auth/bootstrap', { cookies: cookies(renewed[0]) })).status, 200);
});
test('expired owner elevation cannot change network settings', async () => {
  const s = setup(); const ownerCookies = await owner(s); s.advance(601000);
  assert.equal((await s.request('/api/admin/home-network/current', { cookies: ownerCookies })).status, 403);
});
test('network canonicalization rejects ambiguous IPv4 and recognizes equivalent IPv6', () => {
  assert.equal(clientIp(new Request(origin, { headers: { 'CF-Connecting-IP': '2001:0db8:0:0::1' } })), '2001:db8::1');
  assert.throws(() => clientIp(new Request(origin, { headers: { 'CF-Connecting-IP': '127.1' } })));
});

test('a verified home IPv6 subnet admits another device but not a neighbouring subnet', async () => {
  const s=setup();
  await s.store.set('_authConfig/home',{paused:false,ipv6:'2001:db8:abcd:1234::11',ipv6Subnet:'2001:db8:abcd:1234::/64'});
  assert.equal((await s.request('/auth/bootstrap',{headers:{'CF-Connecting-IP':'2001:db8:abcd:1234::22'}})).status,200);
  assert.equal((await s.request('/auth/bootstrap',{headers:{'CF-Connecting-IP':'2001:db8:abcd:1235::22'}})).status,401);
  await s.store.set('_authConfig/home',{paused:false,ipv6Subnet:'2001:db8::/32'});
  assert.equal((await s.request('/auth/bootstrap',{headers:{'CF-Connecting-IP':'2001:db8:abcd:1234::22'}})).status,401);
});

test('owner must explicitly choose subnet trust and replacing IPv6 clears an old subnet', async () => {
  const s=setup();const ownerCookies=await owner(s);
  const request={cookies:ownerCookies,headers:{'CF-Connecting-IP':'2001:db8:abcd:1234::11'}};
  assert.equal((await s.request('/api/admin/home-network/current',{...request,body:{trustIpv6Subnet:true}})).status,200);
  assert.equal((await s.store.get('_authConfig/home')).data.ipv6Subnet,'2001:db8:abcd:1234::/64');
  await s.request('/api/admin/home-network/current',request);
  assert.equal((await s.store.get('_authConfig/home')).data.ipv6Subnet,null);
});
test('provider calls are throttled before external work', async () => {
  const s = setup(); const device = await home(s); let last;
  for (let i = 0; i < 11; i++) last = await s.request('/api/gemini/test', { method: 'GET', cookies: cookies(device) });
  assert.equal(last.status, 429); assert.equal(s.calls(), 10);
});
test('Access assertion validation checks signatures, exact audience, issuer and expiry', async () => {
  const keys = await crypto.subtle.generateKey({ name:'RSASSA-PKCS1-v1_5', modulusLength:2048, publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const publicKey = await exportJWK(keys.publicKey); publicKey.kid='local-access-key'; publicKey.alg='RS256';
  const previous=globalThis.fetch;
  globalThis.fetch=async url=>{assert.equal(String(url),env.ACCESS_ISSUER+'/cdn-cgi/access/certs');return Response.json({keys:[publicKey]});};
  try {
    const jwt=await new SignJWT({email:'owner@example.test'}).setProtectedHeader({alg:'RS256',kid:'local-access-key'}).setIssuer(env.ACCESS_ISSUER).setAudience('owner').setSubject('test-subject').setIssuedAt().setExpirationTime('5m').sign(keys.privateKey);
    const request=new Request(origin,{headers:{'Cf-Access-Jwt-Assertion':jwt}});
    assert.equal((await accessIdentity(request,env.ACCESS_ISSUER,'owner')).email,'owner@example.test');
    await assert.rejects(accessIdentity(request,env.ACCESS_ISSUER,'family'));
    await assert.rejects(accessIdentity(new Request(origin),env.ACCESS_ISSUER,'owner'));
    const expired=await new SignJWT({email:'owner@example.test'}).setProtectedHeader({alg:'RS256',kid:'local-access-key'}).setIssuer(env.ACCESS_ISSUER).setAudience('owner').setSubject('test').setIssuedAt(1).setExpirationTime(2).sign(keys.privateKey);
    await assert.rejects(accessIdentity(new Request(origin,{headers:{'Cf-Access-Jwt-Assertion':expired}}),env.ACCESS_ISSUER,'owner'));
  } finally {globalThis.fetch=previous;}
});
test('migrated TMDB, Gemini and email handlers call providers directly with private credentials', async()=>{
  const previous=globalThis.fetch; const calls=[];
  globalThis.fetch=async(url,init={})=>{
    const address=String(url);calls.push(address);
    assert.ok(!address.includes('cloudfunctions.net'));
    if(address.includes('api.themoviedb.org/3/search/movie')) return Response.json({results:[{id:42,title:'Synthetic Fixture'}]});
    if(address.includes('api.themoviedb.org/3/movie/42')) return Response.json({id:42,title:'Synthetic Fixture',videos:{results:[]}});
    if(address.includes('generativelanguage.googleapis.com')) {
      assert.equal(init.headers['x-goog-api-key'],'synthetic-ai-key');
      return Response.json({candidates:[{content:{parts:[{text:'["Synthetic Fixture"]'}]}}]});
    }
    if(address==='https://api.emailjs.com/api/v1.0/email/send') {assert.equal(JSON.parse(init.body).accessToken,'synthetic-mail-private');return new Response('OK');}
    throw new Error('Unexpected provider endpoint');
  };
  const config={...env,TMDB_API_KEY:'synthetic-tmdb',GEMINI_API_KEY:'synthetic-ai-key',EMAILJS_SERVICE_ID:'synthetic',EMAILJS_TEMPLATE_ID:'synthetic',EMAILJS_PUBLIC_KEY:'synthetic',EMAILJS_PRIVATE_KEY:'synthetic-mail-private'};
  try {
    const search=await providerRequest(new Request(origin+'/api/tmdb/search?query=Synthetic&allowR=true'),config,{});
    assert.equal((await search.json()).results.length,1);
    const details=await providerRequest(new Request(origin+'/api/tmdb/details/42'),config,{});assert.equal((await details.json()).id,42);
    const ai=await providerRequest(new Request(origin+'/api/gemini/vibe',{method:'POST'}),config,{vibe:'Synthetic'});assert.deepEqual((await ai.json()).titles,['Synthetic Fixture']);
    const mail=await providerRequest(new Request(origin+'/api/email/send',{method:'POST'}),config,{type:'test',details:'Synthetic'});assert.equal((await mail.json()).success,true);
    assert.equal(calls.length,5);
  } finally {globalThis.fetch=previous;}
});

test('Firestore REST uses the named database, typed values, CAS and paginated private storage', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const config = { ...env, GOOGLE_PRIVATE_KEY: await exportPKCS8(keys.privateKey), GOOGLE_PRIVATE_KEY_ID: 'store-test' };
  const previous = globalThis.fetch; let conflict = false; let reads = 0; let commits = 0;
  globalThis.fetch = async (address, init) => {
    const url = String(address);
    if (url === 'https://oauth2.googleapis.com/token') {
      const assertion = init.body.get('assertion');
      const { payload } = await jwtVerify(assertion, keys.publicKey, { issuer: config.GOOGLE_CLIENT_EMAIL, audience: url });
      assert.match(payload.scope, /datastore/); assert.match(payload.scope, /identitytoolkit/);
      return Response.json({ access_token: 'synthetic-access', expires_in: 3600 });
    }
    assert.match(url, /^https:\/\/firestore.googleapis.com\/v1\/projects\/demo-fmn\/databases\/movienight\/documents/);
    assert.equal(init.headers.Authorization, 'Bearer synthetic-access');
    if (url.endsWith(':commit')) {
      const write = JSON.parse(init.body).writes[0];
      assert.match(write.update.name, /databases\/movienight\/documents\/_authSessions\/fixture$/);
      assert.deepEqual(write.update.fields, { ratings: { mapValue: { fields: { whole: { integerValue: '5' }, half: { doubleValue: 3.5 } } } }, active: { booleanValue: true } });
      assert.deepEqual(write.currentDocument, commits++ === 0 ? { exists: false } : { updateTime: 'version-one' });
      return Response.json({}, { status: conflict ? 409 : 200 });
    }
    if (url.includes('?pageSize=')) {
      reads++;
      if (reads === 2) assert.match(url, /pageToken=next%2Fpage/);
      return Response.json({ documents: [{ name: 'documents/_authSessions/' + reads, updateTime: 'version-one', fields: { count: { integerValue: String(reads) } } }], ...(reads === 1 ? { nextPageToken: 'next/page' } : {}) });
    }
    return Response.json({ updateTime: 'version-one', fields: { ratings: { mapValue: { fields: { half: { doubleValue: 3.5 }, whole: { integerValue: '5' } } } }, missing: { nullValue: null } } });
  };
  try {
    const store = new FirestoreStore(config);
    assert.deepEqual((await store.get('_authSessions/fixture')).data, { ratings: { half: 3.5, whole: 5 }, missing: null });
    const data = { ratings: { whole: 5, half: 3.5 }, active: true };
    await store.set('_authSessions/fixture', data, 'new');
    conflict = true;
    await assert.rejects(store.set('_authSessions/fixture', data, 'version-one'), error => error.status === 409);
    assert.deepEqual((await store.list('_authSessions')).map(row => row.data.count), [1, 2]);
  } finally { globalThis.fetch = previous; }
});

test('Google revocation disables existing UIDs and reports failed disabled imports as pending', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const config = { ...env, GOOGLE_PRIVATE_KEY: await exportPKCS8(keys.privateKey), GOOGLE_PRIVATE_KEY_ID: 'revoke-test' };
  const previous = globalThis.fetch; let missing = false; let failedImport = false; let imports = 0;
  globalThis.fetch = async (address, init) => {
    const url = String(address);
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'synthetic-access', expires_in: 3600 });
    assert.match(url, /^https:\/\/identitytoolkit.googleapis.com\/v1\/projects\/demo-fmn\/accounts:/);
    const input = JSON.parse(init.body);
    if (url.endsWith(':update')) {
      assert.equal(input.localId, 'device_synthetic'); assert.equal(input.disableUser, true); assert.match(input.validSince, /^\d+$/);
      return Response.json(missing ? { error: { message: 'USER_NOT_FOUND' } } : {}, { status: missing ? 400 : 200 });
    }
    assert.ok(url.endsWith(':batchCreate')); imports++;
    assert.deepEqual(input.users, [{ localId: 'device_synthetic', disabled: true }]);
    return Response.json(failedImport ? { error: [{ index: 0, message: 'DUPLICATE_LOCAL_ID' }] } : {});
  };
  try {
    await disableIdentity('device_synthetic', config); assert.equal(imports, 0);
    missing = true; await disableIdentity('device_synthetic', config); assert.equal(imports, 1);
    failedImport = true; await assert.rejects(disableIdentity('device_synthetic', config), error => error.status === 503);
  } finally { globalThis.fetch = previous; }
});
