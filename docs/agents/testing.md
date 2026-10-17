# Test isolation

Read before browser checks or tests that add, rate, delete, seed, or change profile/turn data. Routine verification never deploys or mutates production.

## Current boundaries

- A localhost Vite server with ordinary `.env` values can still initialize production Firebase. Origin alone does not isolate data.
- Current source gates listeners behind custom-token sign-in. Disabling Firebase shows the sign-in gate; it does not provide an authorized local-mode UI.
- Startup seeding and client reset/reseed paths were removed. Historical seeds live outside the client in `scripts/admin/`.
- Vite proxies `/auth` and `/api` to localhost port 8788, not the live Google Function. A manual Pages runtime can still use live credentials; inspect bindings first.
- The old `playwright.config.ts` suite uses port 5173, may reuse a server, and includes mutating tests and obsolete invite assumptions. Do not run it wholesale or against live services. Page routing does not intercept separate `page.request` calls.

## Supported isolated checks

From the repository root, with Node 24 and Java 21+ available:

```powershell
npx tsc --noEmit
npm run typecheck:edge
npm run build
npm run test:auth
npm run test:runtime
npm run test:rules:isolated
npm run test:browser:isolated
```

`test:auth` mocks external network calls explicitly. `test:runtime` executes the generated Worker and a separate synthetic test module in local workerd with external network denied. Build the Worker first. No production signing key is used.

Emulator commands use `firebase.test.json`, project `demo-fmn`, named database `movienight`, Firestore port 8180, and Auth port 9199. Scripts refuse absent or unexpected emulator destinations. Start only when their ports are free; do not stop another editor's processes. `firebase emulators:exec` stops its own emulators when the test finishes.

`scripts/test-rules.mjs` uses synthetic movies and metadata, tests allowed and denied operations, and clears only its demo emulator database. Permission-denied logs are expected negative cases. It never restores family records.

`scripts/test-browser.mjs` starts its own Vite on port 5188 with explicit demo settings and `VITE_USE_EMULATORS=true`. The client rejects that flag for non-demo project IDs. A fresh Chromium context blocks unexpected external requests; edge enrollment and owner endpoints are synthetic responses. The SDK exchanges a test token with Auth Emulator and synchronizes synthetic data with Firestore Emulator. The harness stops its Vite process on exit. Screenshots are ignored under `.test-build/`.

## Evidence limits

Auth Emulator accepts unsigned custom tokens; its success does not validate production signatures. Separate native crypto/workerd tests validate RS256 format/signatures. Mocked Access/provider calls do not prove real policy, IAM, quota, or provider behavior. Viewport checks do not prove installed iPhone/Android PWA behavior.

See the [implementation handoff](../trusted-device-implementation.md#remaining-staging-and-production-steps) for disposable staging checks covering real token exchange, OAuth, revocation, ingress headers, Access return/freshness, and device storage. Production checks require coordinated rollout authorization and raw backups. Report the layer actually verified; never substitute a mock or emulator result for live evidence.
