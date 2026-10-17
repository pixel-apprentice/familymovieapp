# 🎬 Family Movie Night

A real-time Progressive Web App (PWA) and living dashboard for organizing family movie nights, tracking watchlists, logging family member ratings, and staying synchronized across personal devices.

---

## ✨ Features

- **Curated Watchlist & History**: Track upcoming queue picks, watched archive, theatrical release years, and high-resolution poster art.
- **Family Member Ratings**: Half-star precision ratings for Jack, Simone, Mom, and Dad, with quick-rate shelves for recent movie nights.
- **Real-Time Pulse Sync**: Instant multi-device updates across phones, tablets, and desktops using Cloud Firestore.
- **TMDB & Poster Integration**: Automatic metadata, synopsis, genre categorization, and YouTube theatrical trailer embeds via The Movie Database (TMDB).
- **Progressive Web App (PWA)**: Installable standalone app on iOS, Android, and macOS/Windows with offline asset caching via Workbox (`vite-plugin-pwa`).
- **iOS Safari Polish**: Tailored edge-to-edge support with safe-area insets (`viewport-fit=cover`), touch highlight resets, and 16px input font sizing to prevent unwanted mobile zoom.
- **Trusted Devices**: Automatic enrollment at home, family email verification away, remembered devices, and owner-only controls. Implemented locally; production cutover is pending. See the [implementation handoff](docs/trusted-device-implementation.md).

> [!NOTE]
> **Decommissioned TV / Couch Mode**: Legacy Google Cast (CAF) sender integrations and the experimental `/couch` route were decommissioned in commit `a737843` in favor of the unified Web PWA experience.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Motion (`motion/react`), Lucide React, Sonner
- **Backend & Database**: Cloud Firestore (Native instance `movienight` in project `family-movie-night-a0ee5`), Firebase Auth; Cloudflare Pages edge APIs (legacy Google Function retirement candidate in `functions/`)
- **Deployment & Hosting**:
  - **Production Web**: Cloudflare Pages (`family-movie-night` &rarr; [`https://movies.guiditta.net`](https://movies.guiditta.net)) behind Cloudflare Zero Trust Access
  - **Legacy CDN / Preview**: Firebase Hosting (`gen-lang-client-0712399561` &rarr; `https://gen-lang-client-0712399561.web.app`)
- **Data & APIs**: TMDB API, Google Gemini API (`@google/genai`), EmailJS

---

## 🚀 Getting Started

### Prerequisites
- Node.js 24 (Wrangler/emulator tooling)
- Java 21+ for isolated Firebase emulator checks
- npm or pnpm

### 1. Installation
```bash
npm install
```

### 2. Environment Setup
Copy `.env.example` to `.env` and fill in necessary configuration keys:
```bash
cp .env.example .env
```
Key configuration variables:
- `VITE_FIREBASE_*`: Firebase project credentials (`family-movie-night-a0ee5`)

Runtime secrets belong in private Pages bindings, using `.dev.vars.example` as the list of names. Configure a dedicated Google signing identity, exact app origin, owner/family emails, Access audiences, and provider keys as described in the [handoff](docs/trusted-device-implementation.md#required-runtime-configuration). Never put signing/provider secrets in `VITE_*`. No runtime signing key is checked in or provisioned by this implementation.

### 3. Development Server
```bash
npm run dev
```
Vite serves `http://localhost:5173` and proxies `/auth` and `/api` to a local Pages runtime on port 8788. An authenticated manual preview requires matching HTTPS origin/runtime configuration; static preview alone cannot supply these routes. Use the isolated browser harness below for repeatable local checks.

Agents should start with [AGENTS.md](AGENTS.md) and [HANDOFF.md](HANDOFF.md). Before browser tests, follow [test isolation](docs/agents/testing.md); localhost can still connect to live services.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite development server with hot module replacement (`localhost:5173`) |
| `npx tsc --noEmit` *(or `npm run lint`)* | **Typechecks** the frontend codebase with TypeScript compiler checks |
| `npm run build` | **Compiles** frontend, PWA and Pages Worker together into `dist/` (*Note: does not run `tsc`*) |
| `npm run preview` | Serves static assets only; does not run authenticated routes |
| `npm run typecheck:edge` | Typechecks Pages edge code and bindings |
| `npm run test:auth` / `npm run test:runtime` | Isolated authentication/provider tests and native workerd checks |
| `npm run test:rules:isolated` | Candidate Firestore rules against synthetic emulator data |
| `npm run test:browser:isolated` | Dedicated Chromium harness with demo Auth/Firestore and mocked edge enrollment |

> [!WARNING]
> **Build vs. Typecheck**: `npm run build` executes `vite build` directly without running `tsc`. Always run `npx tsc --noEmit` before building or committing to verify type safety.

---

## 🔒 Trusted-device access

The app runs on Cloudflare and Firebase and does not depend on the owner's PC. New devices on the trusted home connection enroll automatically; new remote devices verify an approved family email and may select Remember this device. Ordinary access is shared-family access. Only a fresh verification of the configured owner's email permits device revocation, labels, home-IP updates, or pausing enrollment.

The old invite code and hostname bypass are removed from source. A valid edge session is required for APIs and token renewal; direct Firestore access requires the family claim. Remembered-device cookies renew within browser limits. Existing Firebase ID tokens can retain access for roughly one hour after revocation, and downloaded data cannot be remotely erased.

**Not deployed:** use the [rollout handoff](docs/trusted-device-implementation.md) for secrets, real-platform staging checks, backups, and coordinated rules/API/Access cutover. Do not deploy the candidate frontend against public production rules or retire the old Google endpoint independently.

---

## 💾 Database Safeguards & Scripts

Historical family seed data is isolated in `scripts/admin/`, outside the public bundle. The new seed utility defaults to a count-only dry run and allows writes only to an explicitly configured localhost `demo-*` emulator.

Legacy maintenance scripts reside in `scripts/`:
- `backup_live_database.mjs`: Exports Firestore movie catalog to JSON (`backup_movies.json`).
- `restore_to_firestore.mjs`: Restores catalog data to Firestore.

> [!CAUTION]
> - Always target database instance `movienight` (never default, which was deleted).
> - Family star ratings support half-stars (3.5, 4.5). REST scripts must handle both `doubleValue` and `integerValue`.
> - Never execute restore or mutating test scripts against the live production database during routine checks.
