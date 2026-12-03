# Family Movie Night — Subsystem Invariants

> Extracted from `AGENTS.md` (2026-12-02) to keep root `AGENTS.md` lean. Read before modifying auth, Firestore rules/queries, PWA layout, or deployment config.

## Access Control & Security Model
- **Pages Edge & Device Trust (`edge/index.ts`):** Bundled into Pages advanced-mode `_worker.js`; `/auth/*` and `/api/*` share the Pages origin (do not attach a competing standalone Worker route). Trusted home address auto-enrolls devices; remote enrollment verifies a signed Access assertion for an approved family email. `HttpOnly`, `Secure`, host-bound cookies carry private device credentials; only verifier hashes are stored server-side. Only the owner email can elevate to manage devices/trusted addresses.
- **Client Gate (`src/contexts/AuthContext.tsx`):** Gates the app before data listeners mount; Firebase custom tokens are minted at the edge and kept with in-memory Auth persistence. Never restore `SecurityGateway`, hostname auto-bypass, invite-code auth, anonymous sign-in, or client seeding.
- **Database Rules (`firestore.rules`):** Require `request.auth.token.family_device == true` with bounded schema validation; auth/config/audit collections are server-private. Never restore public rules as a rollback. All DB tests must use `demo-*` emulators or a disposable staging project (`docs/agents/testing.md`).

## Firestore Database Integrity
- **Active Instance (`'movienight'`):** Always pass `'movienight'` to `initializeFirestore(app, ..., 'movienight')`. `(default)` and `movies` were deleted in Sep 2026 and return `404 NOT_FOUND`.
- **Decimal Star Ratings (`doubleValue` vs `integerValue`):** Half-stars (0.5–5.0, or `0` when cleared) encode as `doubleValue` or `integerValue` in Firestore REST/JSON. Every export/migration/backup script must parse both.
- **Live Data Protection:** Never forcibly reset or mutate live `movienight` records in tests or scripts.

## Mobile & PWA Standards
- `vite.config.ts` uses `registerType: 'autoUpdate'` and caches `image.tmdb.org` + Google Fonts (`navigateFallback: 'index.html'`).
- Keep `viewport-fit=cover`, `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`, `text-base` (`16px` minimum on inputs to prevent iOS Safari zoom), and `overflow-x-hidden` on the layout root.
- **Decommissioned:** Couch Mode, `/couch`, and Chromecast CAF v3 (`a737843`) are retired—do not restore unless explicitly requested.
