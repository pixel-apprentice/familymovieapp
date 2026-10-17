import { build } from 'esbuild';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
globalThis.self = { location: new URL('https://movies.test/'), registration: { scope: 'https://movies.test/' } };
await build({ entryPoints: ['node_modules/workbox-routing/NavigationRoute.mjs'], bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', define: { 'process.env.NODE_ENV': '"production"' }, outfile: '.test-build/navigation-route.mjs' });
const { NavigationRoute } = await import('../.test-build/navigation-route.mjs');
let navigation;
class NetworkOnly { constructor() {} }
const workbox = new Proxy({ NavigationRoute, NetworkOnly, createHandlerBoundToURL: () => async () => new Response('shell'), registerRoute: route => { if (route instanceof NavigationRoute) navigation = route; } }, { get: (target, key) => key in target ? target[key] : function () {} });
vm.runInNewContext(fs.readFileSync('dist/sw.js', 'utf8'), { self: { addEventListener() {}, skipWaiting() {}, location: { href: 'https://movies.test/sw.js' } }, define: (_deps, callback) => callback(workbox), URL, console });
assert.ok(navigation, 'Generated service worker must register its actual navigation route');
const matches = path => navigation.match({ request: { mode: 'navigate' }, url: new URL(path, 'https://movies.test') });
for (const path of ['/auth', '/auth/email/complete', '/auth/owner/complete?return=1', '/api', '/api/health', '/cdn-cgi/access/authorized?nonce=synthetic', '/cdn-cgi/access/logout']) assert.equal(matches(path), false, path + ' must reach the network');
for (const path of ['/', '/stats', '/movie/synthetic']) assert.equal(matches(path), true, path + ' must retain SPA navigation');
console.log('Passed generated PWA navigation checks using the real Workbox NavigationRoute: auth/API bypass the shell; app navigation remains offline-capable.');
