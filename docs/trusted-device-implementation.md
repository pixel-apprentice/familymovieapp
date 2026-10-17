# Trusted-device implementation and rollout handoff

Branch: `main`; implementation baseline: `2777bec`; prepared 2026-10-17 by Codex. The implementation commit can be identified with `git log -1 --oneline`.

Status: **Deployed and verified live in production** as of commit `7919dc3` (2026-10-17). Cloudflare Pages advanced mode, claim-based Firestore security rules, Cloudflare Access email/owner completion routes, and trusted home-IP enrollment are active on `movies.guiditta.net`. Public database access is closed.

The [agreed design](trusted-device-access-plan.md) remains the product specification. This document records the candidate implementation, reproducible checks, remaining platform validation, and deployment prerequisites. Follow [HANDOFF.md](../HANDOFF.md) for checkout ownership.

## What is implemented

- Pages advanced-mode source in `edge/`; `npm run build` generates the frontend, `dist/_worker.js`, and `dist/_routes.json` as one Pages deployment artifact. Dynamic paths fail closed and do not fall through to the SPA. Static delivery remains with Pages; do not add a competing standalone Worker route.
- Native Web Crypto RS256 Firebase custom tokens, separate Google service-account OAuth assertions, and Firestore REST storage in named `movienight`. No Firebase Admin SDK or Worker-to-Google-Function authentication bridge.
- Host-bound HttpOnly remembered-device cookies; hashed verifiers; daily rotation with a two-minute overlap for concurrent tabs; private server-side sessions; temporary email sessions capped at 12 hours. Remembered cookies renew up to the browser's 400-day issuance limit on bootstrap/status checks. Browser storage policies can still require reenrollment.
- Automatic home enrollment using verified Cloudflare ingress headers, exact production-origin enforcement, POST/JSON/origin/custom-header protections, and private Firestore rate buckets. Unknown credentials do not silently reenroll during renewal; the user can explicitly enroll at home again under the agreed policy.
- Cloudflare Access assertion verification and single-use cookie-bound email flows. Owner elevation requires the exact configured owner email and a recently issued assertion, lasts ten minutes, and remains separate from ordinary device trust. Recovery is possible without an existing family device.
- Owner-only device listing/labels/revoke-one/revoke-all, pause controls, and a one-click server-derived home-IP update. New home-IP configuration starts paused until the owner explicitly enables enrollment. Replacing an address does not require deployment and preserves the verified address of the other IP family. Exact IPv6 addresses remain the default. The owner can explicitly trust one IPv6 /64 LAN subnet; broader ISP prefixes are rejected. The home LAN subnet was separately verified during the iPhone sign-in repair; see [iPhone fix evidence](iphone-sign-in-fix.md).
- All existing TMDB, Gemini, party, Wrapped, and EmailJS route handlers run at the edge. A bounded adapter preserves legacy provider behavior while removing Express and the Google SDK from the edge bundle. Private provider keys stay in runtime bindings; browser requests are same-origin and never fall back to a Google application URL.
- Claim-only Firestore rules with no per-device document lookups. Movie schema checks preserve optional/legacy fields, partial rating maps, zero-to-clear and half-stars. Private auth/config/audit data is inaccessible to client SDKs. Ordinary clients cannot seed, delete configuration, or change `isSeeded`.
- Family sign-in and owner settings UI, authorization-gated listeners, in-memory Firebase Auth, periodic/foreground session checks, logout and local-cache cleanup. Missing configuration is a sign-in failure, not a grant of access to stale local movie data.
- Historical seed data moved to `scripts/admin/historical-seed-data.ts`; startup seeding and client reset/reseed paths removed. The seed utility is dry-run by default and refuses live projects, requiring an explicitly named `demo-*` project and localhost emulator for writes. Existing production restoration scripts were not executed.
- A Google Function tombstone candidate returns HTTP 410 after deployment; Firebase/Vercel legacy proxy rewrites were removed from the candidate configuration. These changes do not retire any currently deployed URL until explicitly deployed at cutover.

## Revocation contract

Edge sessions are marked revoked first, denying new edge API and bootstrap/renewal calls. The edge then disables that Firebase UID and advances its `validSince` using privileged Google REST calls. For a never-exchanged custom token whose UID does not yet exist, it attempts to import that UID disabled. Failure is reported as **Firebase revocation pending**, not complete. The owner can retry individual devices or all pending devices from the UI; no automatic background retry service is configured.

Existing Firebase ID tokens can retain direct Firestore access until expiry (roughly one hour after successful Firebase disable/revocation). Short custom-token lifetimes and five-minute cooperative checks do not eliminate this window. Real Google disabled-UID/import behavior and long-lived listener expiry still need disposable-project staging verification. An emulator does not prove these production semantics. Offline downloaded data cannot be remotely erased. Returning to the trusted home connection allows fresh enrollment unless the owner pauses it.

## Required runtime configuration

Use the checked-in `.dev.vars.example` for binding names only. Never put a service-account key into `VITE_*`, browser storage, the repository, or build-time substitutions.

| Binding | Requirement |
| :--- | :--- |
| `APP_ORIGIN` | Exact HTTPS production origin; use a separate exact staging origin in a separate Pages project. Preview/legacy hosts do not enroll against production. |
| `GOOGLE_PROJECT_ID` | Production backend project, or a separate disposable Firebase project in staging. Database name remains `movienight`. |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY_ID`, `GOOGLE_PRIVATE_KEY` | Dedicated project service account and PKCS#8 private key; store the key as an encrypted Pages runtime secret. No key has been provisioned by this implementation. |
| `OWNER_EMAIL` | The owner's verified approved email; do not infer it from allowlist ordering. |
| `FAMILY_EMAILS` | Comma-separated exact family email addresses, including the owner. |
| `ACCESS_ISSUER` | Exact HTTPS Cloudflare team issuer without trailing slash. |
| `ACCESS_FAMILY_AUD` | Audience for `/auth/email/complete`, protected by the approved family email Access policy. |
| `ACCESS_OWNER_AUD` | Distinct audience for `/auth/owner/complete`, owner-email-only, configured with short application sessions. A cached old assertion fails the freshness check; test forced fresh issuance and recovery in staging. |
| Provider bindings | TMDB/Gemini keys and EmailJS service/template/public/private keys from the existing approved configuration. Separate staging provider credentials where needed. |

Verify the service account can perform the required Firestore reads/writes and Firebase Auth user update/import operations only in the intended project. Prefer a custom least-privilege IAM role; do not grant project Owner. Server OAuth bypasses client Firestore rules, so credential containment and handler authorization are essential. Rotate keys with a new key ID, validate the replacement in staging, then remove old keys after overlap. Missing bindings fail closed.

Configure Access completion paths before use, review existing bypass path precedence, and keep the main site gate until rules and legacy API retirement are ready. Enable Pages fail-closed behavior for dynamic-runtime exhaustion in both production and preview. Wrangler Pages rejects the Workers `observability` field; inspect redacted application events with Pages Functions logs/tail instead. Persistent log/trace integration is not configured. Application logs omit credentials, assertions, movie payloads, and provider error bodies. The PWA excludes `/auth`, `/api`, and `/cdn-cgi` from SPA navigation caching so email and Cloudflare authorization callbacks reach the network.

Firestore `_authRate`, `_authFlows`, and `_authOwner` records carry expiry information. Plan administrative TTL/cleanup for expired records; client rules never allow this cleanup. Device verifiers are not removed on an inactivity schedule. Rate limits are persisted server-side rather than relying on an isolate-local counter.

## Local checks

Prerequisites: `npm ci`, Node 24, and Java 21+ for the Firebase emulator CLI. Java can be an existing system runtime; the ignored `.tools/` runtime used in this session is not a repository dependency.

```powershell
npx tsc --noEmit
npm run typecheck:edge
npm run build
npm run test:auth
npm run test:runtime
npm run test:pwa
npm run test:rules:isolated
npm run test:browser:isolated
```

- `test:auth`: 23 isolated tests with network calls denied except explicit synthetic provider/JWKS mocks; tests the real native signing format, Access validation, session rotation, ownership, flow replay, throttling, provider migration, and pending revocation behavior.
- `test:runtime`: compiled Worker executed in local workerd, verifying native RS256 signatures, asset forwarding, and fail-closed configuration. External network is blocked. This uses Miniflare's installed V4-options compatibility adapter explicitly.
- `test:rules:isolated`: 47 checks against the actual named `movienight` database and candidate rules in project `demo-fmn`, with synthetic fixtures only. Expected permission-denied log messages are negative-test evidence, not suite failure.
- `test:browser:isolated`: dedicated Vite port 5188 plus demo Auth/Firestore emulators. Verifies Chromium sign-in, real emulator SDK exchange/listeners, old invite rejection, owner UI, home-IP request wiring, pause/label actions, logout, and a mobile-width check. Cloudflare enrollment/owner endpoints are mocked. Auth Emulator deliberately does not validate custom-token signatures; signature validation is covered separately by native crypto/runtime tests.
- The build scans emitted JS/JSON/HTML/maps for seed markers and private-key material. No historical seed data is imported into the browser or precache. Source/control-plane history and old reachable deployments require their own review.

The frontend/edge TypeScript checks, full build/privacy scan, and Google tombstone build passed. `npm audit --omit=dev` reported zero known production dependency vulnerabilities; this does not cover the separate development-tooling dependency graph.

The local emulator configuration uses Firestore port 8180 and Auth port 9199, explicitly requires `demo-*` Firebase project IDs, and does not reuse the ordinary test suite's server on port 5173. Do not run the old browser suite against production. Vite now proxies `/auth` and `/api` to a local Pages runtime at port 8788; it no longer defaults to the live Google Function.

For manual Pages preview, set an exact HTTPS local origin in a private `.dev.vars` and use local HTTPS. The checked-in example has no usable credentials. `npm run preview` serves static assets only and cannot validate authenticated server routes. Regenerate binding types with `npm run types:edge` after binding changes.

## Remaining staging and production steps

1. Provision a separate disposable Firebase/Pages staging environment and runtime secrets; no staging project or signing key was created in this implementation. Prove real custom-token exchange, OAuth/IAM, disabled existing/nonexistent UID handling, refresh-token invalidation, and actual residual token/listener window there.
2. Validate real Cloudflare Access completion/owner freshness and return navigation, edge-observed IPv4/IPv6 identity, Pages invocation routes, protected preview hosts, runtime quotas/fail-closed behavior, and key rotation. Test installed Safari/iPhone and Android PWA storage/email returns on real devices. Chromium viewport checks do not substitute for these.
3. Before authorized production mutation, back up the raw live movie/metadata documents, IDs, types, rating maps, deployed rules, Access policies, and immutable deployment revisions. Record the actual live baseline; do not restore to an assumed movie count.
4. Deploy the complete client/Worker artifact while retaining the main Access gate. Initialize only private auth configuration using owner verification; do not alter or reseed existing movies/configuration. Verify owner recovery and a protected pilot.
5. At coordinated cutover, deploy candidate claim rules, deploy the Google 410 tombstone or otherwise deny/delete every confirmed legacy application endpoint, and account for the old us-central1/us-east1 URLs and alternate hosting consumers. Do not deploy unrelated functions or retire unknown consumers blindly.
6. Verify direct unauthenticated data/API denial and private-bundle removal, then change main-site Access to the dedicated enrollment/owner-path model. Retain preview/legacy protections. Verify home automatic enrollment and remembered remote use with a family pilot.
7. Compare IDs and rating maps to the raw backup baseline, confirm provider parity, and record native device evidence. A coordinated cutover has not happened merely because this commit exists.

Rollback keeps database/API access closed: restore a compatible protected deployment or restricted maintenance state. Do not restore public Firestore permissions to make an old client work. Rebuild both assets and Worker when deploying source; a branch switch alone does not rebuild `dist/`.
