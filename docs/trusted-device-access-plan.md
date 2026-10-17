# Trusted-device access: proposed design for Antigravity review

Date: 2026-10-17 (America/New_York)  
Baseline: `6def5c6`  
Status: proposed design; product decisions agreed, implementation and deployment not started.

## Purpose and review scope

Make Family Movie Night easy for the family to open while protecting the movie database and backend independently of the website's sign-in screen. Keep normal operation entirely cloud-hosted, with no dependency on the owner's PC being awake.

Antigravity: review this proposal against the current checkout and cloud configuration. Identify material security gaps, unnecessary complexity, migration hazards, and simpler alternatives that preserve the agreed behavior. Distinguish blockers from optional improvements and explain each proposed deviation. This artifact requests review, not implementation or changes to live services, rules, policies, or data.

Read [AGENTS.md](../AGENTS.md), [HANDOFF.md](../HANDOFF.md), the [domain guide](agents/domain.md), and [test isolation](agents/testing.md) before acting. This proposal does not describe the current authentication implementation and does not itself authorize rollout.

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

Retain Pages, Firestore real-time listeners, and the existing Google backend. Add a small same-origin Cloudflare Worker for `/auth/*` and `/api/*`, with its source/configuration in a separate directory such as `edge/`. Do not confuse this with the existing Google `functions/` directory.

```mermaid
flowchart TD
    A[Open movies.guiditta.net] --> B{Valid remembered device?}
    B -->|Yes| F[Authorize shared-family app]
    B -->|No| C{Trusted home connection?}
    C -->|Yes| D[Enroll device automatically]
    C -->|No| E[Approved family email verification]
    E --> D
    D --> F
    F --> G[Authorized Firestore real-time sync]
    F --> H[Authorized backend API calls]
```

The ordinary app/sign-in shell may be public after its embedded family data is removed. Data authorization must hold independently of hostname, shell visibility, client-side routing, and Cloudflare Access. Only the production hostname may enroll or refresh production remembered-device credentials; preview and legacy hosts must not provide alternate enrollment paths.

### Remembered credentials and Firebase identities

1. Issue a cryptographically random credential unique to each browser installation in a host-only `Secure`, `HttpOnly` cookie, using a `__Host-` name and `Path=/`. Choose SameSite behavior compatible with the email return flow and enforce CSRF protection separately.
2. Keep only a hashed verifier in server-only storage. Store enrollment method, active/revoked status, creation time, and throttled last-use information. Optional device labels are conveniences, not proof of hardware identity.
3. Renew cookie lifetime during legitimate use and rotate credentials without breaking concurrent tabs or requests. Define bounded overlap and replay behavior before implementation. Neither logs nor URLs may contain device secrets, Firebase tokens, or email-verification assertions.
4. A valid device session allows the Google backend to mint a Firebase custom authentication token for a unique per-device UID. Firebase Auth uses in-memory persistence, leaving the HttpOnly cookie as the durable app credential.
5. Firebase ID tokens and SDK refresh credentials still exist during the running session. Revocation must therefore be checked through an active-device authorization record in both rules and APIs; cookie revocation alone is insufficient.
6. Temporary remote sessions get no persistent remembered-device credential. Define and test browser-session restoration behavior rather than promising that every browser closure clears a session.

Use Google-managed credentials and least-privilege signing permissions for the backend. Do not download or publish service-account private keys to the client or repository. Ordinary anonymous Firebase users must not become family members merely because `request.auth` exists.

### Home enrollment and remote email enrollment

- Use the client network identity observed at the trusted Cloudflare ingress. Ignore caller-supplied assertions about being on the LAN. The Google backend must authenticate the Worker-to-backend connection before accepting any forwarded home-address assertion.
- Define an authenticated origin channel, such as a rotated server-only edge credential with stripped/replaced incoming internal headers. Fail closed when the credential or network configuration is absent. A raw `CF-Connecting-IP`, `Origin`, or CORS policy is not sufficient origin authentication.
- Enrollment and credential changes require same-origin protections, appropriate HTTP methods, nonce/CSRF validation, and rate limiting. Automatic home enrollment must not be triggerable by a malicious unrelated website visited by someone at home.
- Reuse Cloudflare Access email verification on a dedicated completion path rather than gating every normal visit. Verify the Access assertion's signature, trusted issuer, exact audience, expiration, and current family-email allowlist. Bind the flow to single-use browser state and validate redirect destinations.
- A trusted cookie cannot bypass the existing whole-site Access gate by itself. Replace that gate deliberately only after the app, data, and API authorization boundary is proven. Review all existing path-specific Access applications and precedence.
- Handle verified home IPv4 and IPv6 configuration explicitly. Do not trust an entire ISP range. If the home address changes, keep existing devices working and fall back to email for new devices until the owner updates the address.
- Do not automatically replace the trusted home address with the current address of any signed-in visitor. The owner action must identify the exact connection being trusted and require explicit confirmation.

### Data and API authorization

- Add private device/session records without changing existing movie IDs, collection names, or rating maps. A concrete implementation may separate session verifiers from a compact active-device record used by rules.
- Require the authenticated UID's server-managed active-device record for movie and permitted metadata operations. Block clients from granting themselves membership, restoring revoked devices, or changing credential records.
- Restrict metadata changes to intended app fields. Seeding flags and authentication configuration must not become writable through ordinary family operations.
- Enforce schema validation compatible with actual existing records, optional fields, partial family rating maps, half-stars, and the current zero-to-clear behavior. Audit before tightening; do not rewrite data to fit an invented schema.
- Put authorization before expensive operations, provider calls, or sensitive cache access in backend handlers. Require active-device authorization on direct Google URLs as well as same-origin routes. Rate-limit AI, email, enrollment, and authentication operations.
- Normalize frontend API URLs to the same-origin proxy. Resolve the existing production/development region and `/api` prefix differences without breaking search or AI behavior.
- Mark authentication responses and private API responses non-cacheable. Keep them out of shared CDN and service-worker caches. Keep permitted static poster/font caching separate from authorization.

### Client startup, logout, and administration

- Replace `SecurityGateway` hostname/passkey trust and unconditional anonymous sign-in with session bootstrap and authorized app startup. Old `fmn_invite_code` values and magic links must not grant new production authorization.
- Start Firestore listeners only after authorization. Treat denied authentication as denied access, not as a successful fallback to stale local family data.
- Remove automatic production seeding from ordinary startup. Move any necessary restoration tooling and historical seed data out of the shipped frontend; remove obsolete client reset/reseed paths.
- Preserve normal queue, rating, theme, search, and synchronization behavior. On logout or detected revocation, stop listeners, sign out of Firebase, and clear local family caches as far as the browser permits. No design can remotely erase data already downloaded to an offline device.
- Provide owner-only device listing, labels, revoke-one/revoke-all, home-address management, and enrollment pause controls. Home enrollment never grants administrative privileges.
- Bind administration to the actual owner's existing approved email, determined and verified before configuration. Do not pick the first allowlist entry or trust an email supplied by the client. Define/test short-lived elevated-session freshness; a persistent family-device cookie alone is insufficient.
- Keep email-based owner recovery available even when all devices are revoked or the home address changes. Routine family access remains shared; identifying a browser for revocation does not identify the family member using it.

## Implementation surfaces

| Area | Expected work |
| :--- | :--- |
| New `edge/` module | Worker routing, trusted ingress assertions, origin authentication, cookie forwarding, no-store behavior, host restrictions, and rate limits. |
| `functions/src/index.ts` and focused backend modules | Enrollment/session lifecycle, Firebase custom-token issuance, Access assertion verification, owner controls, and shared API authorization middleware. |
| `src/contexts/AuthContext.tsx`, `src/App.tsx`, `src/services/firebase.ts` | Authenticated bootstrap, in-memory Firebase auth, loading/error states, and removal of passkey/hostname authorization. |
| `src/contexts/useFirebaseData.ts`, `DataContext.tsx`, `src/hooks/useDatabaseSeed.ts` | Authorized listeners, safe logout/cache handling, and removal of ordinary startup/reset seeding. |
| `src/services/apiConfig.ts` and API clients | Consistent authenticated same-origin requests without duplicate path prefixes. |
| `firestore.rules`, emulator configuration, tests | Active-device checks, schema/metadata boundaries, direct-access denial, and isolated integration coverage. |
| Settings/admin UI | Small trusted-device screen and owner-only controls; no per-person login requirements for ordinary use. |
| Deployment docs and Cloudflare configuration | Path-specific email/admin protection, exact host/audience inventory, coordinated cutover and secure rollback. |

This table identifies seams, not a requirement to put all new logic into existing large files.

## Rollout and rollback

1. Recheck checkout ownership and current cloud configuration. Capture raw backups of movies and relevant metadata with document IDs, Firestore types, integer/double ratings, and maps intact; verify completeness. Snapshot deployed rules, Access policy configuration, and hosting/backend revisions. Do not blindly overwrite `backup_movies.json` or assume the old 100-movie baseline is current.
2. Implement and test against isolated Firebase Auth/Firestore/Functions emulators or a disposable test project, including the named database and actual rules. No production mutating browser tests.
3. Pilot the full home/email/session flow on an isolated environment with test data and production-like Cloudflare routing. Verify token signing and owner recovery without opening production data.
4. Deploy new protected backend capabilities and the compatible frontend while retaining the existing website gate. Use versioned endpoints/feature flags as needed to prevent a half-migrated client from silently failing.
5. Cut over Firestore rules and API authorization only with a verified recovery path and compatible client. Restrict or retire old API routes; old cached clients and alternative hosts must not retain unauthenticated data access.
6. Relax the whole-site Access gate only after database/API denial tests pass. Preserve the dedicated verified-email and administrative paths. Verify exact route precedence and production/preview/legacy host behavior.
7. Pilot with the owner, then a family device, checking both browser and installed PWA journeys. Keep authentication state separate from movie data; compare catalog IDs and ratings against the backup baseline.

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
| Spoofed home-IP/origin headers or direct Cloud Function request | Cannot enroll or bypass authorization. |
| Revoke remote device | Existing cookie and still-valid Firebase ID token cannot authorize subsequent online operations; verify listener behavior separately. |
| Revoked device returns home | Reenrolls under the agreed policy unless home enrollment is paused. |
| Home address changes | Trusted devices still work; new devices use email until owner updates configuration. |
| Multiple tabs/credential renewal | No rotation race, duplicate device storm, or unexpected sign-out. |
| Anonymous Firebase user, legacy invite code, preview/legacy host | No unauthorized production family data or membership access. |
| Public app assets | No embedded family watch-history seed dataset or secrets. |
| Logout/offline/cache | Defined cache cleanup and truthful offline/revocation behavior; no false remote-wipe promise. |
| Movie regressions | Queue/history IDs, partial rating maps, zero/half-star values, search, metadata, and real-time sync preserved. |
| Recovery and rollback | Owner can recover through email; rollback keeps database/API access closed. |

Run frontend typecheck/build, functions build, meaningful session/API tests, rules emulator tests, and isolated browser tests. Separately report actual iPhone/Android installed-PWA validation, particularly email returns and storage persistence. Passing mocks do not prove Cloudflare routing, signing IAM, live revocation, or mobile behavior.

## Review questions for Antigravity

1. Can a materially simpler design preserve direct Firestore synchronization, protected durable credentials, per-browser revocation, and automatic home enrollment? Explain the tradeoffs rather than swapping in a shared permanent token.
2. Is the proposed Worker-to-Google trust boundary resistant to direct-origin calls and forged forwarding headers? How will secrets rotate and missing configuration fail?
3. Are the email completion flow, administrative freshness checks, CSRF controls, concurrent credential renewal, and API session checks fully specified before coding?
4. Do Firestore rules deny revoked/unapproved devices even with an otherwise valid Firebase token? What are the measured rule-read costs and limits?
5. Will installed iOS/Android PWAs preserve the intended experience across browser email verification, app restarts, and cookie renewal? Prototype the uncertain behavior in staging.
6. Does the cutover close direct API/database access before relaxing the website gate, without reseeding data or making recovery depend on permissive rules?

Return a short verdict, blockers with evidence, recommended design changes, and remaining validation work. Keep the agreed family-facing decisions intact unless a concrete constraint requires revisiting one.

## Primary references consulted

- [Firebase custom tokens](https://firebase.google.com/docs/auth/admin/create-custom-tokens): custom device identities and Google-managed token signing.
- [Firebase session management](https://firebase.google.com/docs/auth/admin/manage-sessions): short-lived ID tokens, refresh credentials, and revocation.
- [Firebase auth persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence): persistence choices and per-origin behavior.
- [Firestore rule conditions](https://firebase.google.com/docs/firestore/security/rules-conditions): server-controlled membership lookups and access-call limits/costs.
- [Cloudflare Access application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/): route-specific protection and precedence.
- [Cloudflare Access assertion validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/): signed identity assertions and rotating public keys.
- [Cloudflare request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/): client-IP handling and Worker subrequest caveats.
- [Chrome cookie lifetime limits](https://developer.chrome.com/blog/cookie-max-age-expires/): 400-day issuance cap and renewal; storage can be removed earlier.
