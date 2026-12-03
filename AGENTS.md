# AGENTS.md

> Read [HANDOFF.md](HANDOFF.md) before editing, and update it when finished.
> Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md) · Subsystem invariants: [docs/INVARIANTS.md](docs/INVARIANTS.md) · Browser test isolation: [docs/agents/testing.md](docs/agents/testing.md)

## Git & Scope
- Work on `main` in this folder (per `C:\Users\jguid\AI\AGENTS.md`); stage files by name, commit, and push to `origin` (never `legacy-source`).
- Local tracking uses `.scratch/` markdown files (`docs/agents/issue-tracker.md`)—no external issue tracker.
- Couch Mode (`/couch`, Chromecast CAF) is decommissioned; do not restore.

## Verified Commands
```powershell
# Typecheck + build (MANDATORY: npm run build does NOT run tsc)
npx tsc --noEmit
npm run typecheck:edge
npm run build   # Always re-run after git checkout/switch before deploying

# Offline test suites (no network, no live DB)
npm run test:auth      # 23 tests
npm run test:runtime
npm run test:pwa
npm run test:logic     # 6 tests

# Deploy (Cloudflare Pages: https://movies.guiditta.net)
npx wrangler pages deploy dist --project-name family-movie-night
# Functions (only if functions/ changed):
cd functions; npm run build; cd ..; npx firebase deploy --only functions --project family-movie-night-a0ee5
```

## Critical Traps & Production Bans
- **Firestore instance:** Always target `'movienight'` in `initializeFirestore(...)`—never `getFirestore(app)` without `'movienight'`. Support both `doubleValue` and `integerValue` for half-star ratings.
- **Never run** `tests/*.spec.ts`, `scripts/backup_live_database.mjs`, `scripts/restore_*.mjs`, or `scripts/admin/*` without explicit owner instruction—they talk to production.
- **Never** mutate live `movienight` data in tests; use `demo-*` emulators or disposable staging.
- **Never** read or print `.env`, `.dev.vars`, service-account keys, or Pages secrets.
