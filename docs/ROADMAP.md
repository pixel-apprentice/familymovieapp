# Family Movie Night: roadmap

Written 2026-11-17 by Claude Opus 5.5. Priority order; one session each. Sources: `HANDOFF.md`, `docs/trusted-device-implementation.md`, and the code.

"Model" is the cheapest model I expect to do the item well. **TOP MODEL** marks items where a mistake exposes the family's data or loses ratings.

Every item ends with `npx tsc --noEmit`, `npm run typecheck:edge`, `npm run build`, `npm run test:auth`, `npm run test:logic` passing and a `HANDOFF.md` entry. Never deploy or touch the live database without the owner's instruction.

## Now

### 1. Land or drop the other agent's security edits
- **State on 2026-11-17**: uncommitted changes to `edge/auth.ts`, `edge/crypto.ts`, `firestore.rules`, `scripts/test-auth.mjs`, `scripts/test-rules.mjs`, plus `index.html`, `public/robots.txt`, `public/_headers`, `AGENTS.md`, `HANDOFF.md`. All offline checks pass with them in place.
- **Work**: ask the owner whether that work is finished. If so, run `npm run test:rules:isolated` (needs Java 21 and the Firebase CLI), review the diff, commit by name. Do not deploy as part of this.
- **Model**: Opus 5.5, medium effort (it is security code).

### 2. Retire the old Playwright suite
- **Work**: `tests/*.spec.ts` and `playwright.config.ts` can mutate data and test removed invite flows. Move them under `archive/` (ask first) and remove any npm script that runs them. Point docs to `test:browser:isolated`.
- **Model**: Sonnet 5.5, low effort.

### 3. Unit tests for the random pick and filters
- **Work**: move the weighting and filter/sort logic out of `useMovieFilters.ts` into a pure `src/utils/moviePicking.ts` (same code, no behaviour change), import it from the hook, and test it in `scripts/test-logic.mjs` (deterministic by passing a random function).
- **Done**: `test:logic` covers picker weight, genre novelty, filter combinations and the "recent" ordering rule; `tsc` clean.
- **Model**: Sonnet 5.5, medium effort.

### 4. Fix the backup script's array branch
- **Work**: in `scripts/backup_live_database.mjs`, decode array elements with the same rules as fields (string, integer, double, boolean, map). Read-only change to a script; do not run it against production without the owner.
- **Done**: a small fixture test in `test-logic.mjs` for the decoder (extract the decoder into a function first).
- **Model**: Sonnet 5.5, medium effort.

## Next

### 5. Retire `functions/`
- Marked as a retirement candidate. Confirm nothing calls it (edge `/api/*` replaced it), then remove with the owner's OK. Deleting the deployed function is a deploy step: owner only.
- **Model**: Sonnet 5.5, medium effort.

### 6. Retire the Firebase Hosting preview
- `gen-lang-client-0712399561.web.app` still serves an old build. Owner decides; then disable hosting for that project.
- **Model**: owner action; a model writes the steps.

## Only with a top model

### 7. Any change to device trust, token signing or Firestore rules — **TOP MODEL**
- `edge/auth.ts`, `edge/crypto.ts`, `edge/store.ts`, `firestore.rules`. Add allowed and denied cases to `test:auth` and `test-rules.mjs` for every change. Opus 5.5 at high effort or better. Staging checks in `docs/trusted-device-implementation.md` before any production rollout.

### 8. Data migrations or restores — **TOP MODEL**
- Raw backup first, handle `doubleValue` and `integerValue`, dry-run against the emulator, owner present for the live run.
