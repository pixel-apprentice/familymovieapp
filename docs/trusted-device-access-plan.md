# Trusted-device access: proposed design for Antigravity review

Date: 2026-10-17 (America/New_York)

Baseline: `29acc7f`

Status: implemented locally after Antigravity engineering review; not deployed. See the [implementation and rollout handoff](trusted-device-implementation.md) for passing checks, configuration, and remaining staging work. The phased checklist below remains the rollout acceptance criteria; local completion does not establish production acceptance.

Revision decisions: consolidate application backend logic on Cloudflare Pages advanced mode, sign Firebase custom tokens at the edge, use claim-only Firestore authorization with bounded revocation delay, add owner-controlled one-click home-IP updates, and purge bundled seed history as the first implementation phase. This supersedes the original Worker-to-Google-Functions bridge and per-operation device-document lookups in rules.

## Purpose and review scope

Make Family Movie Night easy for the family to open while protecting the movie database and backend independently of the website's sign-in screen. Keep normal operation entirely cloud-hosted, with no dependency on the owner's PC being awake.

Antigravity: review this proposal against the current checkout and cloud configuration. Identify material security gaps, unnecessary complexity, migration hazards, and simpler alternatives that preserve the agreed behavior. Distinguish blockers from optional improvements and explain each proposed deviation. This artifact requests review, not implementation or changes to live services, rules, policies, or data.

Read [AGENTS.md](../AGENTS.md), [HANDOFF.md](../HANDOFF.md), the [domain guide](agents/domain.md), and [test isolation](agents/testing.md) before acting. The baseline evidence below describes the pre-migration deployment; consult the implementation handoff for current source. This proposal does not itself authorize production rollout.

## Agreed product decisions

| Situation | Required behavior |
| :--- | :--- |
| New browser/device on the trusted home Internet connection | Automatically enroll with shared-family access; no email or owner approval. |
| Trusted browser at home or away | Open the app without routine sign-in prompts while its credential remains valid. |
| New browser away from home | Verify one of the existing approved family email addresses. |
| Successful remote email verification | Offer Remember this device; selected means the same lasting trust as home enrollment. Unselected means a temporary session. |
| Ordinary family operations | Preserve shared-family access and current movie/rating workflows; no mandatory individual profiles for authentication. |
| Device administration | Only the owner's email-verified account can manage devices, change trusted home addresses, or pause enrollment, even when at home. |
| Runtime hosting | Cloud services only; no PC-based proxy, enrollment service, or address updater. |

The owner explicitly accepted that guests sharing the home public Internet connection can also gain lasting access. IP-based enrollment cannot reliably distinguish family Wi-Fi from guest Wi-Fi behind the same public address. This decision is settled, not awaiting approval.

"Indefinite" means no scheduled server-side reauthentication deadline for a remembered device. Browser storage deletion, private browsing, browser/profile changes, and browser-imposed cookie limits can still require reenrollment. A revoked browser can enroll again on the home connection under the agreed policy; pause home enrollment to prevent this. Do not promise a permanent physical-device ban using browser cookies or fingerprints.

## Evidence and current architecture

The following observations were made read-only in this chat on 2026-10-17; recheck relevant configuration before implementation or rollout:

| Surface | Observed evidence |
| :--- | :--- |
| Frontend hosting | Cloudflare Pages project `family-movie-night`; `movies.guiditta.net` points to `family-movie-night-77h.pages.dev`, not a PC tunnel. |
| Website access | Main Cloudflare Access application has an Allow policy containing four exact family email entries, no home-IP rule, and `4320h` configured application session duration. This is configuration evidence, not proof that a browser will never be challenged during that period. |
| Other deployment hosts | Separate Access applications exist for the Pages production hostname and its wildcard deployment hosts. The custom hostname also has asset-specific bypass applications; account for path precedence during migration. |
| Database access | Browser talks directly to named Firestore database `movienight` in `family-movie-night-a0ee5`. A single unauthenticated REST read returned HTTP 200 and one document. No live write or delete was attempted. |
| Source rules | `firestore.rules` allows public movie reads/deletes and title-validated unauthenticated movie writes. Metadata permissions are also permissive. Do not equate this source inspection with testing every deployed permission. |
| Backend | `functions/src/index.ts` exports a public HTTP Cloud Function in `us-east1`; source has no family/device authorization middleware before its search, AI, and email handlers. |
| Firebase Auth | Live admin configuration was readable, Identity Toolkit was ENABLED, and anonymous sign-in was enabled. This supersedes older documentation describing Auth as disabled. Custom-token signing permissions have not been verified. |
| Startup and static data | `App.tsx` calls `useDatabaseSeed`; both that hook and `DataContext.tsx` import historical family seed data. Authentication changes must not trigger reseeding or publish private history in a public app bundle. |

The separate Plex/request link may use home-hosted services. It is outside this authentication migration; do not alter those services or their access policies.

## Proposed architecture

Retain Cloudflare Pages and direct authenticated Firestore real-time listeners. Consolidate `/auth/*` and `/api/*` application handlers on **Pages Functions advanced mode**, implemented as a single Module Worker in the existing Pages deployment. Migrate the current search, Gemini, and email handlers to that runtime, calling providers directly. Google remains the managed identity/database provider, not a second application backend. There is no Worker-to-Cloud-Function proxy, HMAC bridge, or Firebase Admin SDK runtime dependency in the target design.

Keep TypeScript server source in `edge/` and compile it into `dist/_worker.js` after the Vite asset build. Pages advanced mode ignores the repository's `/functions` directory; this avoids treating the existing Google Functions sources as Pages file-based routes. Do not add a standalone Worker route or another custom-domain owner on `movies.guiditta.net`: the existing Pages project `family-movie-night` continues owning it. Pages' internal Worker routes dynamic requests and uses `env.ASSETS.fetch(request)` for assets that reach the handler. See the [advanced-mode contract](https://developers.cloudflare.com/pages/functions/advanced-mode/).

Generate an explicit `dist/_routes.json` invocation allowlist for `/auth`, `/auth/*`, `/api`, and `/api/*`; ordinary static content remains with Pages. Unknown dynamic paths return a non-cacheable 404 rather than falling through to the SPA or old Google URLs. Configure Pages to fail closed if dynamic execution is unavailable. Include Cloudflare Access's path precedence in route tests: email-completion and owner step-up paths remain separately protected, while ordinary device-authorized endpoints are handled by this Worker. The production build/deploy pipeline must include both assets and the compiled Worker; `vite build` alone will no longer be the complete deployment artifact.

```mermaid
sequenceDiagram
    participant B as Browser / installed PWA
    participant P as Pages advanced-mode Worker
    participant C as Cloudflare Access
    participant D as Firestore
    participant F as Firebase Auth
    participant U as TMDB / Gemini / EmailJS
    B->>P: POST /auth/bootstrap (device cookie, CSRF proof)
    P->>D: Read private session / home-IP configuration
    alt Valid existing device
        P->>P: Check active session and renew cookie
    else New device on trusted home connection
        P->>D: Create private device/session record
    else New remote device
        P-->>B: Require approved-family email verification
        B->>C: Complete email verification
        C->>P: Return with signed Access assertion and bound flow state
        P->>P: Verify issuer, audience, expiry, email, and state
        P->>D: Create remembered or temporary device session
    end
    P->>P: Web Crypto RS256 custom JWT, claims.family_device=true
    P-->>B: HttpOnly device cookie and short-lived custom token (no-store)
    B->>F: signInWithCustomToken
    F-->>B: ID token and in-memory refresh credential
    B->>D: Real-time reads / writes with ID token
    Note over B,D: Rules check family_device claim and schema, no device get()
    opt Authorized provider request
        B->>P: /api/* with device cookie and required CSRF proof
        P->>D: Validate active server-side session
        P->>U: Call provider directly
        U-->>P: Provider response
        P-->>B: Authorized response
    end
    opt Owner updates home address
        B->>P: POST /api/admin/home-network/current with owner step-up
        P->>P: Verify owner and derive address at Cloudflare ingress
        P->>D: Store trusted address and audit entry
        P-->>B: Updated; no deployment required
    end
    opt Owner revokes device
        B->>P: Revoke device with owner step-up
        P->>D: Mark device/session revoked
        P->>F: Privileged REST: disable UID and revoke refresh tokens
        P-->>B: Report edge block and Firebase revocation status
        Note over B,F: Existing ID token may access Firestore until expiry, roughly one hour
    end
```

The ordinary app/sign-in shell may be public after its embedded family data is removed. Data authorization must hold independently of hostname, shell visibility, client-side routing, and Cloudflare Access. Only the production hostname may enroll or refresh production remembered-device credentials; preview and legacy hosts must not provide alternate enrollment paths.

### Remembered credentials and Firebase identities

1. Issue a cryptographically random credential unique to each browser installation in a host-only `Secure`, `HttpOnly` cookie, using a `__Host-` name and `Path=/`. Choose SameSite behavior compatible with the email return flow and enforce CSRF protection separately.
2. Keep only a hashed verifier in server-only storage. Store enrollment method, active/revoked status, creation time, and throttled last-use information. Optional device labels are conveniences, not proof of hardware identity.
3. Renew cookie lifetime during legitimate use and rotate credentials without breaking concurrent tabs or requests. Define bounded overlap and replay behavior before implementation. Neither logs nor URLs may contain device secrets, Firebase tokens, or email-verification assertions.
4. A valid device session lets the Pages Worker directly mint a Firebase custom authentication token for a unique per-device UID. Firebase Auth uses in-memory persistence, leaving the HttpOnly cookie as the durable app credential. A UID identifies a browser enrollment, not a family member.
5. Firebase ID tokens and SDK refresh credentials still exist during the running session. The Worker checks active server-side sessions for bootstrap/renewal and protected APIs; Firestore rules use the signed claim without a device-document lookup. The revocation window and its limits are specified below.
6. Temporary remote sessions get no persistent remembered-device credential. Define and test browser-session restoration behavior rather than promising that every browser closure clears a session.

### Direct edge signing and Google administration

- Use native `crypto.subtle.importKey` with a PKCS#8 Google service-account private key and `RSASSA-PKCS1-v1_5` / SHA-256 to sign a standard RS256 JWT. Firebase's supported custom-token format does not require the Admin SDK.
- Set `iss` and `sub` to the dedicated project's service-account email, `aud` to Firebase Identity Toolkit's documented custom-token audience, `iat`/`exp` as numeric seconds, and a unique device `uid`. Put authorization in the custom token's `claims` object as `{ "family_device": true }`; after exchange it is available as `request.auth.token.family_device`. Do not confuse this audience or JWT with the Firebase ID token used by Firestore.
- Use a five-minute custom-token exchange lifetime, within Firebase's one-hour maximum. This reduces the exchange/replay window; **it does not shorten the Firebase ID token's approximately one-hour lifetime**. Client refresh checks are not a defense against a malicious client retaining a valid ID token.
- Store the private key only as an encrypted Pages runtime secret, with the service-account identity/key ID configured separately. Never use `VITE_*`, source files, browser storage, committed JSON keys, or build-time substitution for it. Provision separate staging and production identities, validate least-privilege Firestore/Auth administration permissions, and document key rotation, overlap, and emergency removal. This trades the bridge secret for a Google signing credential held at Cloudflare; it removes cross-backend application-secret synchronization, not the need to protect a privileged credential.
- Use the service-account OAuth JWT exchange for short-lived Google access tokens when the Worker must call Firestore REST or Firebase Auth administrative REST. The OAuth assertion has its own audience/scope and is not the Firebase custom token. Reuse unexpired access tokens safely; do not retain mutable per-request identity in module state. Verify the native runtime path in staging rather than assuming the Node Admin SDK works in Workers.
- Session verifiers and trusted-IP settings live in private Firestore documents accessed by the Worker through OAuth/IAM. These server reads occur during authentication/settings/API operations, not on every client movie document read. Public client rules deny these private documents entirely. Do not use eventually consistent KV as the authority for revocation or home-IP replacement in this design.
- Preserve current provider behavior when moving `/tmdb/search`, `/tmdb/details/:id`, `/gemini/*`, and `/email/send` to the Worker. Validate the Gemini SDK against Workers or use its HTTPS API; credentials stay in Pages runtime secrets. Retire the old Google application endpoints at cutover rather than leaving an unauthenticated alternative.

### Home enrollment and remote email enrollment

- Use the client network identity observed at the Pages Worker's Cloudflare ingress on the exact production hostname. Ignore client-supplied IP bodies and arbitrary forwarding headers. Account for Cloudflare Worker-subrequest and IPv6/pseudo-IPv4 caveats; do not deploy an extra proxy layer that silently changes this identity. No downstream application backend needs a forwarded home assertion in this design.
- Fail closed if trusted ingress identity, key material, or network configuration is absent. Request `Origin` and CORS controls supplement CSRF protection; neither proves home-network membership.
- Enrollment and credential changes require same-origin protections, appropriate HTTP methods, nonce/CSRF validation, and rate limiting. Automatic home enrollment must not be triggerable by a malicious unrelated website visited by someone at home.
- Reuse Cloudflare Access email verification on a dedicated completion path rather than gating every normal visit. Verify the Access assertion's signature, trusted issuer, exact audience, expiration, and current family-email allowlist. Bind the flow to single-use browser state and validate redirect destinations.
- A trusted cookie cannot bypass the existing whole-site Access gate by itself. Replace that gate deliberately only after the app, data, and API authorization boundary is proven. Review all existing path-specific Access applications and precedence.
- Handle verified home IPv4 and IPv6 configuration explicitly. Do not trust an entire ISP range. If the home address changes, keep existing devices working and fall back to email for new devices until the owner updates the address.
- In owner-authenticated settings, display the currently observed public address beside **Set Current IP as Trusted Home Network**. One button click calls `POST /api/admin/home-network/current`; the Worker verifies the owner's short-lived step-up and CSRF proof, derives the address itself, then writes private Firestore configuration plus an audit entry. It does not accept an arbitrary IP from the browser, and neither deployment nor manual cloud-console editing is required.
- Replace the previous address for the observed IP family while preserving the separately verified address of the other family. Read the authoritative configuration for new enrollments so a replaced address does not remain trusted through a stale edge/KV cache. Exact addresses are the default; do not infer a broad IPv6/ISP prefix from a single observation. Document IPv6 privacy-address limitations and require separate validation for any stable home-prefix feature.
- A background visit must never move the home address. The labeled owner action is the explicit choice to trust the current connection, including if the owner deliberately clicks it while away. Report the saved address, time, and successful persistence; existing devices are unaffected by a home-address change.

### Data and API authorization

- Add private device/session records without changing existing movie IDs, collection names, or rating maps. They are authoritative at the Worker; they are not looked up by every Firestore rule evaluation.
- Require `request.auth != null && request.auth.token.family_device == true` for movie and permitted metadata operations, in addition to their schema/operation checks. Claims are set only after server-approved enrollment. Ordinary anonymous users, arbitrary Firebase users, and client-supplied profile IDs confer no family authorization. Deny client access to private session, trusted-network, and administrative documents; no client writes may self-grant claims or restore revoked devices.
- Restrict metadata changes to intended app fields. Seeding flags and authentication configuration must not become writable through ordinary family operations.
- Enforce schema validation compatible with actual existing records, optional fields, partial family rating maps, half-stars, and the current zero-to-clear behavior. Audit before tightening; do not rewrite data to fit an invented schema.
- Put active server-side session authorization before expensive operations, provider calls, or sensitive cache access in the Pages API handlers. A Firebase claim alone is not sufficient to call an edge API after its remembered session has been revoked. Rate-limit AI, email, enrollment, and authentication operations.
- Normalize frontend API URLs to same-origin `/api/*`, with no Google region fallback or duplicated `/api` prefix. Retire or deny access to the old Google Functions URLs and Firebase/Vercel rewrites after migration; changing the browser URL alone does not close them.
- Mark authentication responses and private API responses non-cacheable. Keep them out of shared CDN and service-worker caches. Keep permitted static poster/font caching separate from authorization.

### Revocation policy: bounded delay instead of per-document lookups

Sub-second direct-Firestore revocation is not required for this shared household catalog. Select claim-only rules to avoid `get()`/`exists()` device reads on every rule evaluation. A copied, already-issued Firebase ID token may continue direct Firestore reads/writes until its expiration, approximately one hour; this is a deliberate tradeoff, not immediate revocation. Neither shorter custom-token expiry nor cooperative five-minute session checks changes that limit. Validate long-lived listener behavior in staging before stating an exact observed bound.

On owner revocation, first mark the device and its sessions revoked in private Firestore storage, blocking subsequent edge API/session/custom-token requests. Then call Firebase Auth's privileged REST equivalent of `revokeRefreshTokens(uid)` (`projects.accounts:update`, `validSince`) and disable that device UID (`disableUser: true`). Disabling closes the path where an outstanding custom token could otherwise establish another session. Confirm these operations with an actual disposable Firebase account: custom tokens signed directly at the edge must obey the disabled-user restriction. A newly approved reenrollment uses a new UID rather than re-enabling a revoked one.

The owner UI reports edge-session revocation separately from successful Firebase revocation. If Google administration fails, retain the edge block, record pending revocation, and retry; do not claim the one-hour window is bounded from the initial button press while Firebase refresh remains possible. Do not acknowledge a complete revoke-all operation until every targeted identity's status is accounted for.

The legitimate app rechecks its session on startup, foreground return, and at most every five minutes while active; it signs out and stops listeners on denial. Edge API handlers check the authoritative active session per request. Never silently reenroll the same revoked credential during renewal: use the explicit enrollment path, subject to the accepted home-trust policy. Log out/forget-device invalidates its server session and Firebase identity using the same policy. Already-downloaded offline data remains outside server revocation.

If immediate direct-Firestore cutoff becomes a requirement later, revisit stateful rules or moving all data through the authenticated edge. Neither is part of this revision, and the API's active-session checks must not be represented as instant direct-Firestore revocation.

### Client startup, logout, and administration

- Replace `SecurityGateway` hostname/passkey trust and unconditional anonymous sign-in with session bootstrap and authorized app startup. Old `fmn_invite_code` values and magic links must not grant new production authorization.
- Start Firestore listeners only after authorization. Treat denied authentication as denied access, not as a successful fallback to stale local family data.
- **First implementation phase:** remove `useDatabaseSeed` from app startup and both its and `DataContext.tsx`'s historical seed imports/reset paths. Extract the dataset from `src/utils/seedData.ts` into an isolated administrative utility/data location such as `scripts/admin/`, with explicit target selection, dry-run/default refusal, and backup-first execution. Never import it into browser modules or copy it into `public/`, `dist/`, source maps, or precache assets. Preserve every live movie and rating; this is code/data packaging cleanup, not database reseeding.
- Preserve normal queue, rating, theme, search, and synchronization behavior. On logout or detected revocation, stop listeners, sign out of Firebase, and clear local family caches as far as the browser permits. No design can remotely erase data already downloaded to an offline device.
- Provide owner-only device listing, labels, revoke-one/revoke-all, home-address management, and enrollment pause controls. Home enrollment never grants administrative privileges.
- Bind administration to the actual owner's existing approved email, determined and verified before configuration. Do not pick the first allowlist entry or trust an email supplied by the client. Define/test short-lived elevated-session freshness; a persistent family-device cookie alone is insufficient.
- Keep email-based owner recovery available even when all devices are revoked or the home address changes. Routine family access remains shared; identifying a browser for revocation does not identify the family member using it.

## Implementation surfaces

| Area | Expected work |
| :--- | :--- |
| New `edge/` module | Pages advanced-mode handler, native RS256 custom tokens/OAuth, sessions, home-IP configuration, Access verification, owner controls, provider APIs, no-store behavior, and rate limits. |
| Build pipeline and Pages configuration | Compile server TypeScript into `dist/_worker.js`, generate `dist/_routes.json`, bind runtime secrets, fail closed, and deploy one Pages artifact without a standalone Worker route. |
| Existing `functions/src/index.ts` | Source for provider-handler migration and regression comparisons only; retire the Google application endpoints after cutover, with no new auth bridge or Admin SDK dependency. |
| `src/contexts/AuthContext.tsx`, `src/App.tsx`, `src/services/firebase.ts` | Authenticated bootstrap, in-memory Firebase auth, loading/error states, and removal of passkey/hostname authorization. |
| `src/contexts/useFirebaseData.ts`, `DataContext.tsx`, `src/hooks/useDatabaseSeed.ts` | Authorized listeners, safe logout/cache handling, and removal of ordinary startup/reset seeding. |
| `src/services/apiConfig.ts` and API clients | Consistent authenticated same-origin requests without duplicate path prefixes. |
| `firestore.rules`, emulator configuration, tests | Signed `family_device` claim checks without device-document lookups, schema/metadata boundaries, measured revocation behavior, and isolated integration coverage. |
| `scripts/admin/` seed utility/data | Historical dataset isolated from the public bundle and ordinary startup; explicit, backup-first administrative execution only. |
| Settings/admin UI | Owner-only trusted-device controls and one-click Set Current IP as Trusted Home Network; no per-person login requirements for ordinary use. |
| Deployment docs and Cloudflare configuration | Path-specific email/admin protection, exact host/audience inventory, coordinated cutover and secure rollback. |

This table identifies seams, not a requirement to put all new logic into existing large files.

## Phased implementation checklist and rollout

All boxes below are pending. Complete each phase's exit criteria before advancing; emulator success and real-platform staging success are distinct evidence. No phase authorizes production mutation merely by being listed here.

### Phase 0 — purge bundled history first

- [ ] Recheck checkout ownership. Remove startup seeding, browser reset/reseed paths, and imports of historical `seedData` from `useDatabaseSeed.ts` and `DataContext.tsx`; extract the dataset into isolated administrative tooling, never frontend assets.
- [ ] Use synthetic movie fixtures. Typecheck/build, then inspect emitted JS, source maps, public assets, and the service-worker precache for recognizable historical seed entries and imports. Verify normal startup cannot seed or reset a database.
- [ ] Review old reachable Pages/Firebase deployments and cached assets for historical exposure; plan their restriction/retirement and any approved cache purge. Removing the new bundle cannot retract data already downloaded.
- [ ] Exit: no private history in the new public artifact, no live data edits, and a retained administrative recovery path.

### Phase 1 — isolated edge runtime and credentials

- [ ] Create the `edge/` advanced-mode build and explicit invocation routes; test assets, deep links, `/auth`, `/api`, unknown dynamic paths, and fail-closed behavior under the Pages local runtime.
- [ ] Use only a disposable Firebase project or explicitly configured Auth/Firestore emulators with named `movienight` rules. Mock provider HTTP calls by default and block accidental production traffic. Separate staging keys, databases, cookies, host allowlists, and Access audiences.
- [ ] Implement/test PKCS#8 import, RS256 signing, claim nesting, numeric timestamps, audiences, short custom-token expiry, and separate OAuth assertions. Use local test keys; then prove an actual custom-token exchange in the disposable Firebase project. Emulators alone do not prove production key/issuer compatibility.
- [ ] Validate Google OAuth permissions, private Firestore access, disabled-UID sign-in behavior, refresh-token revocation, and key rotation in staging. Test missing/malformed/removed keys without leaking secrets. Generate runtime types and pin a tested compatibility date; use supported redacted logs/metrics for signing, auth failures, and pending revocations.
- [ ] Exit: one deployable Pages artifact and verified native crypto/Google REST paths, with no Cloud Function or HMAC bridge in the request flow.

### Phase 2 — sessions, enrollment, and owner settings

- [ ] Implement durable HttpOnly cookies, hashed verifiers, temporary sessions, renewal/rotation races, replay handling, logout, and deny-on-revocation behavior in the Worker.
- [ ] Test automatic home enrollment with trusted-ingress fixtures and rejection of spoofed IP payloads/headers. Test CSRF, exact-host enforcement, and unknown network configuration. Test real ingress IP behavior on the isolated Pages hostname, not just a locally injected header.
- [ ] Wire the isolated Access email-completion and owner step-up paths; test signatures, issuer/audience, expired assertions, disallowed emails, flow-state replay, redirects, and owner recovery. Confirm no whole-site Access prompt blocks an already trusted device.
- [ ] Implement the one-click owner home-IP button with a Worker-derived address, authoritative private Firestore write, address-family handling, audit entry, and no deployment. Prove that a non-owner cannot update it, a supplied fake address is ignored/rejected, and a replaced address stops enrolling new devices.
- [ ] Implement revoke-one/revoke-all with private edge status plus disabled Firebase UID and refresh revocation. Simulate partial Google failures and retries; distinguish pending from complete. Verify edge denial, cooperative five-minute checks, retained-ID-token access until expiry, and denial after expiry. Test unredeemed pre-revocation custom tokens against the disabled UID.
- [ ] Exit: the agreed family flows and truthful bounded-revocation behavior work in staging, with no private data exposed through the owner interface.

### Phase 3 — claim rules, application client, and provider migration

- [ ] Add claim-only movie/metadata rules, deny all client access to session/network/admin documents, and cover missing/false/malformed claims, ordinary anonymous users, schema boundaries, optional fields, and partial/zero/half-star ratings in rules tests. Confirm no per-device `get()`/`exists()` calls are in the authorization predicate.
- [ ] Replace passkey/hostname/anonymous authorization with session bootstrap and in-memory Firebase sign-in. Gate listeners on successful authorization; test foreground/resume, multiple tabs, logout, denied refresh, and cache cleanup.
- [ ] Migrate every existing TMDB/Gemini/email route into Pages handlers and normalize clients to same-origin `/api/*`. Test authentication before provider calls, error/timeout handling, rate limits, and no-store/service-worker exclusions using isolated providers or deterministic HTTP mocks.
- [ ] Run full frontend build/typecheck, edge typecheck/runtime tests, rules tests, and isolated browser tests. Confirm production artifacts include `_worker.js` and `_routes.json` and contain neither private history nor secrets. Validate provider parity and iPhone/Android installed-PWA email returns in staging; do not present desktop mocks as mobile proof.
- [ ] Exit: feature parity, expected authorization and revocation results, and repeatable isolated tests without calls to the family database or production providers.

### Phase 4 — authorized production cutover

- [ ] Re-read current cloud configuration and capture raw movie/metadata backups preserving document IDs, Firestore types, integer/double ratings, and maps. Verify completeness and record the current IDs/count/rating baseline, not the old 100-movie snapshot. Snapshot deployed rules, Access applications, hosting/backend revisions, and secret/key identifiers without exposing private values.
- [ ] Provision approved production secrets and deploy the complete Pages client/server artifact while retaining the existing website gate. Verify owner recovery and a protected pilot flow; use deployment/version controls to avoid serving mismatched old assets and new auth code.
- [ ] Cut over restrictive claim rules and disable/retire the old unauthenticated Google application endpoints, stale rewrites, and legacy API fallbacks. Verify unauthorized Firestore requests, Google URLs, preview/legacy origins, and old clients cannot bypass the intended boundary. Existing valid claimed ID tokens retain only the explicitly documented revocation window.
- [ ] Relax the whole-site Access gate only after private seed removal and database/API denial checks pass. Preserve dedicated verified-email/owner paths, review existing bypass-path precedence, and retain preview-host protections. Pilot home automatic enrollment and remote remembered access with owner/family devices.
- [ ] Compare live catalog IDs and rating maps with the baseline; no migration-driven reseeding, normalization, or count repair. Record actual routing, device, revocation, and recovery evidence separately from automated checks.
- [ ] Exit: all acceptance criteria below are evidenced or explicitly disclosed as limitations, and recovery/rollback is tested without reopening public data permissions.

### Phase 5 — recovery and maintenance

- [ ] Document rotation of Google signing keys and provider secrets, pending-revocation monitoring/retry, Pages dynamic-runtime limits/fail-closed behavior, owner email recovery, and the one-click home-address update.
- [ ] Revoke/remove retired runtime secrets and Google function access only after proving they have no other consumers. Keep any administrative seed/export utility outside deployable client assets and never execute it as routine verification.
- [ ] Exercise recovery in staging when keys are missing, Auth/Firestore is unavailable, all devices are revoked, or the home address changes. Keep the production cutover inventory with immutable deployment/rule identifiers for rollback.

Rollback must retain a closed data boundary. If authentication fails, restore a compatible protected deployment or put the app into a restricted maintenance state. Do not restore public read/write rules as a convenience fix. A source checkout is not a deployment rollback: rebuild or select a known immutable deployment as appropriate.

Implementation/testing authorization and production rollout authorization remain separate. This plan is not permission to change live rules, Access policies, or data.

## Acceptance criteria

| Case | Required result |
| :--- | :--- |
| Fresh browser at home | Enrolls automatically and uses ordinary shared-family functions. |
| Same browser away from home | Opens without an email prompt; data and APIs remain authorized. |
| Fresh remote browser | Cannot read family data before approved email verification. |
| Unapproved email | Cannot enroll or access private data/APIs. |
| Remember unchecked | No lasting remembered-device credential is issued. |
| Guest/home-enrolled browser | Gets agreed family access, never owner administration. |
| Spoofed home-IP/origin headers or direct old Cloud Function request | Cannot enroll or bypass authorization; old Google application endpoints are retired or denied at cutover. |
| Revoke remote device | Subsequent edge API/session/custom-token requests are denied. Firebase refresh/sign-in is denied after successful disable/revoke; an existing ID token may access Firestore until expiry, approximately one hour. Measure listener behavior and report partial failures honestly. |
| Unredeemed custom token after device revocation | Cannot establish a new Firebase session for its disabled UID. |
| Revoked device returns home | Reenrolls under the agreed policy unless home enrollment is paused. |
| Home address changes | Trusted devices still work; owner uses the one-click button to persist the observed address with no deployment; only the newly trusted address enrolls new devices for that IP family. |
| Firestore authorization cost | Rules use the signed family-device claim and schema checks without device-record lookups on every movie operation. |
| Pages routing | A single advanced-mode Pages Worker handles auth/APIs, with static delivery preserved and no competing standalone Worker route or accidental Google `functions/` routing. |
| Multiple tabs/credential renewal | No rotation race, duplicate device storm, or unexpected sign-out. |
| Anonymous Firebase user, legacy invite code, preview/legacy host | No unauthorized production family data or membership access. |
| Public app assets | No embedded family watch-history seed dataset or secrets. |
| Logout/offline/cache | Defined cache cleanup and truthful offline/revocation behavior; no false remote-wipe promise. |
| Movie regressions | Queue/history IDs, partial rating maps, zero/half-star values, search, metadata, and real-time sync preserved. |
| Recovery and rollback | Owner can recover through email; rollback keeps database/API access closed. |

Run the existing frontend checks plus the new edge build/typecheck/runtime tests, rules emulator tests, and isolated browser tests. While comparing against legacy Google handlers, build those sources if changed; they are not the target application runtime. Separately report actual staging token exchange, Google administrative revocation, Pages routing, and iPhone/Android installed-PWA validation. Passing mocks do not prove real signatures/permissions, routing, token expiration, or mobile behavior.

## Review questions for Antigravity

1. Does the single Pages advanced-mode artifact preserve static delivery and exact auth/API routing, including current Access bypass-path precedence and ignored legacy `/functions` sources?
2. Are direct RS256 custom-token signing, separate Google OAuth assertions, least-privilege keys/secrets, rotation, and fail-closed behavior covered by both runtime tests and a disposable real Firebase exchange?
3. Are email completion, owner step-up, one-click server-derived home-IP changes, CSRF, and concurrent credential rotation specified without trusting client-supplied identity or network values?
4. Do tests prove the distinction between immediate edge denial, successful Firebase refresh/sign-in revocation, and the residual roughly one-hour ID-token window, without per-operation Firestore device reads or a false instant-revocation promise?
5. Are all current provider handlers moved to Cloudflare and old Google URLs retired, with parity, private seed removal, and installed-PWA flows verified before the site gate is relaxed?
6. Can recovery/rollback preserve closed database/API access and the full live catalog without recreating the discarded bridge or reverting to permissive rules?

Return a short verdict, blockers with evidence, recommended design changes, and remaining validation work. Keep the agreed family-facing decisions intact unless a concrete constraint requires revisiting one.

## Primary references consulted

- [Firebase custom tokens](https://firebase.google.com/docs/auth/admin/create-custom-tokens): RS256 signing without the Admin SDK, claim nesting, audiences, and exchange-token lifetime.
- [Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/): native key import and RSA signing support.
- [Google service-account OAuth](https://developers.google.com/identity/protocols/oauth2/service-account): separate server-to-server JWT assertions and access-token exchange.
- [Firebase Auth account administration REST](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/update): privileged `validSince` and `disableUser` operations; verify SDK-equivalent revocation behavior in staging.
- [Firebase session management](https://firebase.google.com/docs/auth/admin/manage-sessions): short-lived ID tokens, refresh credentials, and revocation.
- [Firebase auth persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence): persistence choices and per-origin behavior.
- [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims): trusted claim propagation and rules authorization.
- [Firestore rule conditions](https://firebase.google.com/docs/firestore/security/rules-conditions): authorization/schema predicates and the lookup costs avoided by claim-only device rules.
- [Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/): `_worker.js`, ignored `/functions`, and static-asset forwarding.
- [Pages invocation routing](https://developers.cloudflare.com/pages/functions/routing/): `_routes.json` and fail-closed runtime behavior.
- [Cloudflare Access application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/): route-specific protection and precedence.
- [Cloudflare Access assertion validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/): signed identity assertions and rotating public keys.
- [Cloudflare request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/): client-IP handling and Worker subrequest caveats.
- [Chrome cookie lifetime limits](https://developer.chrome.com/blog/cookie-max-age-expires/): 400-day issuance cap and renewal; storage can be removed earlier.
