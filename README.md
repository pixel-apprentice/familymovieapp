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
- **Access Gateway**: Client invite gating and a reported Cloudflare Access deployment on `movies.guiditta.net`; see [access boundaries and verification limits](AGENTS.md#3-access-control--security-model).

> [!NOTE]
> **Decommissioned TV / Couch Mode**: Legacy Google Cast (CAF) sender integrations and the experimental `/couch` route were decommissioned in commit `a737843` in favor of the unified Web PWA experience.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Motion (`motion/react`), Lucide React, Sonner
- **Backend & Database**: Cloud Firestore (Native instance `movienight` in project `family-movie-night-a0ee5`), Cloud Functions (Node.js 22)
- **Deployment & Hosting**:
  - **Production Web**: Cloudflare Pages (`family-movie-night` &rarr; [`https://movies.guiditta.net`](https://movies.guiditta.net)) behind Cloudflare Zero Trust Access
  - **Legacy CDN / Preview**: Firebase Hosting (`gen-lang-client-0712399561` &rarr; `https://gen-lang-client-0712399561.web.app`)
- **Data & APIs**: TMDB API, Google Gemini API (`@google/genai`), EmailJS

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v20+ or v22 recommended)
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
- `VITE_FAMILY_INVITE_CODE`: Passkey for device authorization (defaults to `familypizza`)
- `TMDB_API_KEY`: The Movie Database API key
- `GEMINI_API_KEY`: Google Gemini API key (for AI suggestions and annual Wrapped)

### 3. Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

Agents should start with [AGENTS.md](AGENTS.md) and [HANDOFF.md](HANDOFF.md). Before browser tests, follow [test isolation](docs/agents/testing.md); localhost can still connect to live services.

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite development server with hot module replacement (`localhost:5173`) |
| `npx tsc --noEmit` *(or `npm run lint`)* | **Typechecks** the frontend codebase with TypeScript compiler checks |
| `npm run build` | **Compiles** production bundle into `dist/` with PWA service worker generation (*Note: does not run `tsc`*) |
| `npm run preview` | Locally serves the compiled production build from `dist/` |

> [!WARNING]
> **Build vs. Typecheck**: `npm run build` executes `vite build` directly without running `tsc`. Always run `npx tsc --noEmit` before building or committing to verify type safety.

---

## 🔒 Access Gateway & Passkey Behavior

- **Component**: [`src/App.tsx`](file:///c:/Antigravity/familymovienight/src/App.tsx) (`SecurityGateway`)
- **Storage Key**: `fmn_invite_code` in `localStorage`
- **Hostname Auto-Bypass**: Devices accessing `https://movies.guiditta.net` automatically authorize and persist `fmn_invite_code` without a PIN challenge (relying on Cloudflare Zero Trust at the edge).
- **Magic Link**: URL parameter `?invite=familypizza` authorizes the client, saves the code, and quietly strips the parameter using `history.replaceState`.
- **Manual Form**: If visited on other origins without a query parameter, displays an access PIN prompt.

---

## 💾 Database Safeguards & Scripts

Maintenance scripts reside in `scripts/`:
- `backup_live_database.mjs`: Exports Firestore movie catalog to JSON (`backup_movies.json`).
- `restore_to_firestore.mjs`: Restores catalog data to Firestore.

> [!CAUTION]
> - Always target database instance `movienight` (never default, which was deleted).
> - Family star ratings support half-stars (3.5, 4.5). REST scripts must handle both `doubleValue` and `integerValue`.
> - Never execute restore or mutating test scripts against the live production database during routine checks.
