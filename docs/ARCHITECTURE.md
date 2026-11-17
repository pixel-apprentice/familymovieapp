# Family Movie Night: architecture

Written 2026-11-17 by Claude Opus 5.5 (handoff kit) from commit `4564ee6` on `main`.

Tags: **[ran]** run on 2026-11-17. **[read]** read in code or docs, not run. Nothing deployed; no Firebase or Cloudflare project touched.

`CLAUDE.md` is the long-form operating guide (topology, security model, database rules, PWA rules, verification matrix). This file is the short map.

## 1. What it is

The family's shared movie list at https://movies.guiditta.net: a queue of movies each person has picked ("wishlist"), a history of watched movies with everyone's half-star ratings, whose turn it is to pick, a weighted random pick, stats and a yearly "Wrapped".

## 2. How it is put together

```
Browser (React 19 + Vite PWA, src/)
   │ 1. GET /auth/...  (same origin)
   ▼
Cloudflare Pages, advanced mode: dist/_worker.js  ← built from edge/*.ts by scripts/build-edge.mjs
   edge/auth.ts       device enrollment: trusted home address, or a Cloudflare Access assertion for an approved email;
                      HttpOnly device cookies; owner-only device management; fails closed without secrets
   edge/crypto.ts     RS256 signing of Firebase custom tokens (service account key is a Pages secret)
   edge/store.ts      tiny Firestore REST client for the server-private auth collections
   edge/providers.ts  /api/*: TMDB search, trailers, Gemini, email (keys stay at the edge)
   │ 2. returns a Firebase custom token with claim family_device = true
   ▼
Browser signs in to Firebase Auth with that token (in-memory persistence), then
src/contexts/useFirebaseData.ts  live listeners on Firestore database "movienight"
   │
   ▼
Firestore (project family-movie-night-a0ee5, database "movienight")
   firestore.rules: every read/write needs request.auth.token.family_device == true, plus schema checks
```

- `src/contexts/AuthContext.tsx` blocks the whole app until step 2 succeeds; there is no local or anonymous fallback.
- `src/constants/movies.ts`: average rating (zeros are "cleared" and ignored), history order (unknown dates last), poster URLs. [ran: `test:logic`]
- `src/hooks/useMovieFilters.ts`: picker/genre filters, sort modes, and the weighted random pick (favours pickers with fewer watched movies and genres not yet watched).
- `functions/`: an old Cloud Function, marked as a retirement candidate.
- `scripts/admin/`, `scripts/backup_live_database.mjs`, `restore_*.mjs`: **talk to the live database**. Historical seed data lives here, never in the client; `build-edge.mjs` fails the build if seed titles or a private key appear in `dist/`.

## 3. Risky and surprising parts

- **Firestore database name is `movienight`.** `getFirestore(app)` without it hits a deleted database (404).
- **Half-star ratings**: Firestore REST encodes 3.5 as `doubleValue` and 5 as `integerValue`. Any script that reads ratings must handle both or it silently drops halves. `scripts/backup_live_database.mjs` handles both for fields and maps, but **its array branch keeps only `stringValue || integerValue`**: a numeric double inside an array would be lost (no such arrays today; genres are strings).
- **Never mutate the live database from a test or script** without the owner's say-so and a raw backup first. A localhost dev server with a normal `.env` still talks to production Firebase.
- **The old Playwright suite** (`tests/*.spec.ts`, `playwright.config.ts`) includes mutating tests and obsolete invite flows. Do not run it.
- **`npm run build` does not type-check.** Run `npx tsc --noEmit` and `npm run typecheck:edge` too.
- **Security changes** (`edge/auth.ts`, `edge/crypto.ts`, `firestore.rules`) were being edited by another agent on 2026-11-17 and were uncommitted. Check `git status` before touching them.
- **Firestore rules tests need the emulator** (Java 21+, Firebase CLI): `npm run test:rules:isolated`. Plain `npm run test:rules` refuses to run without the emulator host set, by design.
- **Two deploy targets** exist (Cloudflare Pages is production; an old Firebase Hosting preview remains). Deploys need the owner's instruction.
- **`CLAUDE.md` and `HANDOFF.md` recommend `git worktree add -b ...`**. The workspace rule (no new branches unless the owner asks) wins.

## 4. Commands

| Command | What | Status 2026-11-17 |
|---|---|---|
| `npx tsc --noEmit` | type-check frontend | **[ran]** clean |
| `npm run typecheck:edge` | type-check the edge Worker | **[ran]** clean |
| `npm run build` | Vite + PWA + `_worker.js` into `dist/`; scans output for private markers | **[ran]** OK |
| `npm run test:auth` | edge auth, all network mocked | **[ran]** 23 passed |
| `npm run test:runtime` | built Worker in local workerd, network blocked | **[ran]** passed |
| `npm run test:pwa` | service worker routing (auth/API bypass the cached shell) | **[ran]** passed |
| `npm run test:logic` | rating and ordering rules (added 2026-11-17) | **[ran]** 6 passed |
| `npm run test:rules:isolated` | Firestore rules in the emulator | not run (needs emulator) |
| `npm run test:browser:isolated` | real Chromium against emulators | not run |

All of the above ran against a working tree that included another agent's uncommitted auth and rules edits.
