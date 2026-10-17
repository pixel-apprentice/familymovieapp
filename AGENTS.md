# Family Movie Night — Agent Directives & Architecture Guide

This document is the **authoritative operational, architectural, and engineering reference** for Family Movie Night (`c:\Antigravity\familymovienight`).
All AI coding agents (Antigravity, Codex, etc.) and human contributors must consult this guide before modifying source code, database logic, security rules, deployment configurations, or UI layouts.

---

## 1. Quick Reference & Context Pointers

| Resource | Path | Description |
| :--- | :--- | :--- |
| **Collaboration & Handoff** | [`HANDOFF.md`](file:///c:/Antigravity/familymovienight/HANDOFF.md) | Multi-agent collaboration rules, Git worktree isolation, and handoff template |
| **Domain Models & Glossary** | [`docs/agents/domain.md`](file:///c:/Antigravity/familymovienight/docs/agents/domain.md) | Entities (`Movie`, ratings, members), status flags, and conventions |
| **Issue Tracking (Local)** | [`docs/agents/issue-tracker.md`](file:///c:/Antigravity/familymovienight/docs/agents/issue-tracker.md) | Local markdown conventions in `.scratch/` (No external tracker) |
| **Browser Test Isolation** | [`docs/agents/testing.md`](docs/agents/testing.md) | Read before running Playwright or interacting with test data |
| **Proposed Trusted-Device Access** | [`docs/trusted-device-access-plan.md`](docs/trusted-device-access-plan.md) | Read when reviewing the proposed authentication migration; agreed product decisions, technical review points, and rollout criteria, not current behavior or rollout authorization |
| **PWA Branding** | [`.agents/skills/PWA_MANAGEMENT.md`](.agents/skills/PWA_MANAGEMENT.md) | Read when changing app names, icons, manifest, or iOS branding; manual reference, not a discoverable `SKILL.md` skill |
| **Watchlist UI Specs** | [`docs/watchlist-redesign-plan.md`](file:///c:/Antigravity/familymovienight/docs/watchlist-redesign-plan.md) | Mobile/desktop layouts, rating shelf, and poster grid architecture |
| **Forensic Incident History** | [`docs/history-recovery-and-audit-walkthrough.md`](file:///c:/Antigravity/familymovienight/docs/history-recovery-and-audit-walkthrough.md) | Historical LevelDB recovery archive, protobuf decoding, and remediation log |
| **Decommissioned Couch Mode** | [`docs/couch-route-evaluation.md`](file:///c:/Antigravity/familymovienight/docs/couch-route-evaluation.md) | Historical evaluation of decommissioned TV/Couch mode (Do NOT restore) |

---

## 2. Multi-Project Topology & Deployments

The application infrastructure spans distinct Google Cloud / Firebase and Cloudflare services:

| Role / Target | Environment | Resources | Primary Command / Target |
| :--- | :--- | :--- | :--- |
| **Production Web (CDN)** | Cloudflare Pages | Live Web PWA (`movies.guiditta.net`) behind Zero Trust | `npx wrangler pages deploy dist --project-name family-movie-night` |
| **Backend & Database** | Google Cloud / Firebase (`family-movie-night-a0ee5`) | Firestore instance `movienight`, Cloud Functions (`functions/`), Security Rules | `npx firebase deploy --only functions --project family-movie-night-a0ee5` |
| **Legacy CDN / Preview** | Firebase Hosting (`gen-lang-client-0712399561`) | Static preview hosting (`https://gen-lang-client-0712399561.web.app`) | `npx firebase deploy --only hosting --project gen-lang-client-0712399561` |

### Production URLs & Access Points
- **Live App**: `https://movies.guiditta.net`
- **Reported Edge Configuration**: Cloudflare Zero Trust Access (Google OAuth / OTP with family email whitelist, 180-day session lifetime). These are recorded operational settings, not verified by the source code; inspect the current Access configuration before relying on them for a deployment or security decision.
- **Legacy Preview**: `https://gen-lang-client-0712399561.web.app/?invite=familypizza`

### Build & Deploy Sequence
```powershell
# 1. Typecheck the TypeScript codebase (MANDATORY: npm run build does not run tsc)
npx tsc --noEmit

# 2. Compile production bundle into dist/ (generates service worker and PWA manifest)
npm run build

# 3. Deploy frontend to Cloudflare Pages (Production)
npx wrangler pages deploy dist --project-name family-movie-night

# 4. If Cloud Functions were modified:
cd functions; npm run build; cd ..
npx firebase deploy --only functions --project family-movie-night-a0ee5
```

> [!WARNING]
> **Build vs. Branch Invariant**: Switching git branches (`git switch` or `git checkout`) alone **does not rebuild `dist/`**.
> If rolling back or deploying a specific commit, you MUST execute `npm run build` after checkout before running deployment commands.

---

## 3. Access Control & Security Model

Treat edge access, the client gateway, and database authorization as separate boundaries:

### 1. Edge Access Layer (Cloudflare Zero Trust)
- Reported configuration is listed above. A hostname bypass in client code does not prove that Access is enabled or establish which origins it protects.
- Client invite gating and edge Access do not authenticate direct Firestore requests; database authorization is evaluated separately by Firestore rules.

### 2. Client-Side Passkey Gateway (`SecurityGateway`)
- **Source Location**: Defined directly in [`src/App.tsx`](file:///c:/Antigravity/familymovienight/src/App.tsx) (lines ~20–118). Note: `src/components/SecurityGateway.tsx` was consolidated into `App.tsx` and does not exist.
- **Storage Key**: `fmn_invite_code` in `localStorage`.
- **Passkey Value**: Matches `import.meta.env.VITE_FAMILY_INVITE_CODE` or defaults to `'familypizza'`.
- **Domain Auto-Bypass**: When accessed on hostname `'movies.guiditta.net'`, `SecurityGateway` automatically sets `fmn_invite_code` in `localStorage` and grants access immediately without a challenge.
- **Magic Link Bypass**: Visiting with query parameter `?invite=familypizza` authorizes the device, saves `fmn_invite_code`, and cleans the URL via `navigate(location.pathname, { replace: true })`.
- **Manual Challenge Form**: Users visiting other hosts without a saved key or query parameter are shown an access code PIN form.

### 3. Firestore Security Rules & Firebase Auth Bypass
- Incident history reports Firebase Auth / Identity Platform disabled or soft-deleted. The client still attempts anonymous sign-in; its current cloud availability was not checked in this documentation pass.
- Current family operations must work without Firebase authentication. An Auth failure does not disable Firestore: local mode requires `db` to be null, as explained in the [test runbook](docs/agents/testing.md).
- **Compatibility Requirement**: Preserve the current unauthenticated family operations unless an authentication migration is explicitly requested. `isValidMovie()` currently checks only the movie title's type and length; it does not validate the complete movie schema or authorize family membership. Consult `firestore.rules` for the separate movie and metadata permissions.

---

## 4. Firestore Database Integrity & Safeguards

### Database Instance Name
- **Active Instance**: Always target Firestore database instance `'movienight'`.
- In `src/services/firebase.ts`, the connection is established via:
  ```typescript
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  }, 'movienight');
  ```
- **CRITICAL**: Never call `getFirestore(app)` without `'movienight'`. The `(default)` and `movies` database instances were deleted in September 2026; unparameterized calls return `404 NOT_FOUND: Cannot serve requests because the database was deleted`.

### Decimal Star Ratings (`doubleValue` vs `integerValue`)
- The star controls support half-stars (0.5 to 5.0); `0` can be stored when clearing a rating. Preserve existing values and absent member entries; do not normalize backups to a narrower range.
- In the Firestore REST / JSON API representation, floating point numbers are encoded as `{"doubleValue": 3.5}` and whole integers as `{"integerValue": "5"}`.
- Any backup, export, migration, or backfill script must parse both `doubleValue` and `integerValue`. Failing to handle `doubleValue` silently wipes decimal ratings.

### Movie Catalog Baseline & Live Data Protection
- **Catalog Count Context**: The 100-movie catalog count (90 watched history, 10 in queue) is the historical restoration baseline, not a verified current count.
- **No Forcible Resets**: Do NOT alter, overwrite, or delete live Firestore records merely to match a 100-movie count. Normal family additions and deletions cause this count to fluctuate naturally.
- **Data Mutation Ban in Tests**: Playwright tests and exploratory scripts must NEVER execute mutating operations (adding, rating, or deleting movies) against the live production `movienight` database.

---

## 5. Decommissioned Hardware Features (Historical Notice)

- **Couch Mode & Casting Decommissioned**: In commit `a737843`, Couch Mode, the `/couch` bootstrap route, TV navigation synchronization hooks, and Chromecast CAF v3 receiver integration were **fully decommissioned**.
- **Rationale**: Low-end Smart TV hardware, browser memory constraints, and CAF receiver initialization loops produced an unreliable TV experience compared to direct mobile and desktop PWA usage.
- **Directive**: Keep these features retired unless the user explicitly requests their restoration; historical documentation is not an implementation requirement.

---

## 6. Mobile & Progressive Web App (PWA) Standards

1. **Vite PWA Configuration**:
   - Configured in [`vite.config.ts`](file:///c:/Antigravity/familymovienight/vite.config.ts) with `registerType: 'autoUpdate'`.
   - Workbox runtime caching is enabled for TMDB image CDN (`image.tmdb.org`), Google Fonts, and SPA navigation (`navigateFallback: 'index.html'`).
   - App shortcuts configured: `Random Movie 🎲` (`/?action=random`) and `Add Movie ➕` (`/?action=add`).
2. **iOS Safari & Safe Area Insets**:
   - `index.html` specifies `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">`.
   - Sticky headers and bottom shelves must incorporate CSS safe area insets: `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
3. **16px Input Font Zoom Fix**:
   - iOS Safari forces an automatic page zoom whenever an `<input>` with `font-size < 16px` receives focus.
   - All input fields must carry `text-base` (`font-size: 1rem` / `16px`) on mobile viewports.
4. **Horizontal Scroll Lock**:
   - Layout root must retain `overflow-x-hidden` to prevent horizontal drift during touch swiping.

---

## 7. Agent Skill Discovery & Tool Instructions

### Installed Local Skills (`.agents/skills/`)
The repository contains 39 engineering and productivity skills in `.agents/skills/`.

### Tool Discovery Mechanisms
- **All Agents**: Automatic loading of this guide and local skills has not been verified across Antigravity, Codex, and other runtimes. Check the current session's loaded guidance and skill list. If a needed item is absent, explicitly read root `AGENTS.md` and the relevant skill file:
  ```text
  .agents/skills/<skill-name>/SKILL.md
  ```
- Follow the workflow using tools available in the current runtime; references to a `Skill` tool or slash command do not establish that those interfaces exist. Report an unavailable required capability rather than claiming the skill ran.
- **No External Issue Tracker**:
  - This repository does **not** use GitHub Issues, GitLab Issues, Jira, or Linear.
  - Skills such as `to-tickets`, `triage`, and `wayfinder` must read and write local markdown files under `.scratch/` or [`HANDOFF.md`](file:///c:/Antigravity/familymovienight/HANDOFF.md), as specified in [`docs/agents/issue-tracker.md`](file:///c:/Antigravity/familymovienight/docs/agents/issue-tracker.md). Agents must never generate arbitrary external ticket numbers.

---

## 8. Safe Verification Runbook & Evidence Calibration

### Build vs. Typecheck Invariant
- `npm run build` runs `vite build`. **It does not perform TypeScript typechecking.**
- `npm run lint` or `npx tsc --noEmit` runs the TypeScript compiler without emitting JS.
- Both commands must be executed and succeed before claiming full verification of frontend changes.
- Documentation-only changes require checking referenced source and links plus `npx tsc --noEmit` before commit; a frontend rebuild is not needed when no application or build inputs change.
- Before browser tests, follow [test isolation](docs/agents/testing.md). A localhost page can still use production Firebase and the live `/api` proxy.

### Evidence-Calibrated Verification Matrix

| Change Surface | Required Verification Command(s) | Verification Evidence | Known Limitations / Disclosures |
| :--- | :--- | :--- | :--- |
| **Frontend UI / Components** | `npx tsc --noEmit`<br>`npm run build` | Zero TS compiler errors; successful Rollup chunk generation | CLI does not prove visual CSS fidelity; requires local browser preview at `localhost:5173` |
| **Firestore Data Hooks** | `npx tsc --noEmit` | Clean type validation | Must verify target database is `'movienight'`; avoid mutating tests on live DB |
| **Security Rules (`firestore.rules`)** | `npx firebase deploy --only firestore:rules --project family-movie-night-a0ee5 --dry-run` | Validation reported by the CLI | Does not prove authorization behavior; use emulator cases for that. A live release is a deployment, not a routine check. |
| **Cloud Functions (`functions/`)** | `cd functions`<br>`npm run build`<br>`cd ..` | Clean `tsc` compilation to `functions/lib/` | Live invocation requires deployment or local emulator execution |
| **PWA / Service Worker** | `npm run build` | Verification of `dist/sw.js` and `dist/manifest.json` generation | Full service worker update lifecycle requires real device / browser cache inspection |

---

## 9. Collaboration, Worktrees & Handoff Policy

- **Pre-Flight Checks**: Always run `git status` and `git log -n 5 --oneline` before making modifications.
- **Active Ownership**: Resolve ownership when another editor is actively working on overlapping files or resources. Preserve unrelated changes; their presence alone does not block scoped work.
- **Worktree Isolation**: When parallel editing is required, create a separate git worktree (`git worktree add ..\familymovienight-<feature> -b <branch>`). Remember that worktrees do NOT isolate the live Firestore database or shared cloud deployments.
- **Handoff Documentation**: Follow the handoff procedure and template in [`HANDOFF.md`](file:///c:/Antigravity/familymovienight/HANDOFF.md).
- **Atomic Commits**: Commit clean, working code changes proactively using Conventional Commits (`feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)`, `chore(...)`).
