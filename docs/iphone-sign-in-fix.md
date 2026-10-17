# iPhone sign-in repair — 2026-10-17

## Production rollout

User-approved deployment of `1b87f6a` completed on 2026-10-17 at [Cloudflare Pages deployment](https://72c9103b.family-movie-night-77h.pages.dev), serving [movies.guiditta.net](https://movies.guiditta.net). The independently verified home IPv6 /64 is enabled; a private settings backup was retained, and all other home settings were verified unchanged.

Read-only live checks confirmed the updated loading-error UI bundle, removal of startup IndexedDB deletion, HTTP 401 for unauthenticated API access, and HTTP 403 for unauthenticated direct Firestore reads. Frontend and edge typechecks, production build/privacy scan, 23 auth cases, PWA routing checks, native Worker checks, and isolated browser flows passed before release. Physical iPhone retry remains pending.

Reported: iPhone 14, normal Safari tab, no VPN/Private Relay. Home enrollment failed; approved email verification succeeded, followed by an endless pizza loading screen.

## Evidence and change

- Recent private enrollment metadata confirmed successful email enrollment and a real Firebase token exchange. This places the observed loading stall after authentication; no family movie data was modified during diagnosis.
- Home trust previously compared an exact IPv6 device address. A regression using two addresses in the same synthetic /64 failed enrollment. Owner-selected /64 trust now admits both, while adjacent networks and broad /32 configuration remain denied. Exact matching remains the default. The owner action derives the subnet from Cloudflare ingress, never from a submitted IP. Saving a new exact IPv6 address clears a previous subnet; IPv4 updates preserve the separately verified IPv6 network.
- The PC's router-advertised global /64 and direct Cloudflare-observed address were checked separately before enabling the actual home LAN subnet. No prefix is inferred from a single remote sign-in, and owner controls remain email-protected.
- Stalling Firestore IndexedDB in the isolated browser harness reproduced post-authentication loading without a movie snapshot. Safari now uses Firestore's memory cache; other browsers retain persistent multi-tab caching. Remembered authorization still uses the existing server cookie. Safari retains live-tab offline behavior, but its movie cache and pending offline edits do not persist across tab closure.
- Startup no longer deletes IndexedDB concurrently with Firebase initialization. A 15-second initial data timeout offers an explicit reload action, without displaying an unauthorized or empty fallback library. A later successful snapshot clears that error automatically.

## Verification

Frontend/edge typechecks and the production build/privacy scan are required. `npm run test:auth` covers 23 cases, including the new subnet boundaries and explicit owner opt-in. `npm run test:pwa` preserves auth/Access callback network routing.

Use the existing isolated Auth/Firestore emulator command from [test isolation](agents/testing.md), with these environment variations for `node scripts/test-browser.mjs`:

| Mode | Environment |
| --- | --- |
| Existing full Chromium flow | No `FMN_TEST_*` overrides |
| Safari cache regression, including reload | `FMN_TEST_BROWSER=webkit`, `FMN_TEST_STALLED_IDB=true` |
| Bounded loading-error screen | `FMN_TEST_STALLED_IDB=true`, `FMN_TEST_EXPECT_LOAD_ERROR=true` |

WebKit must be installed through the project's Playwright runtime. All fixtures are synthetic in demo-fmn; the WebKit test uses an iPhone Safari user agent and does not simulate physical iPhone hardware. The original cache-stall loop timed out waiting for its movie; the repaired WebKit loop loads that movie and survives reload while IndexedDB remains stalled.

The exact browser storage/transport state on the daughter's phone was not captured. The cache diagnosis is a reproduced matching failure mode, not a remotely observed Safari exception. Physical-device retry remains necessary to confirm the reported incident is resolved. Private Relay/VPN traffic will still require email enrollment if its source is outside the trusted network.
