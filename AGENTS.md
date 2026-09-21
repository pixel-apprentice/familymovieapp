# Family Movie Night — Agent Directives & Architecture Guide

This document is the authoritative operational and architectural reference for Family Movie Night. Read this before modifying database logic, security rules, deployment configs, or UI layouts.

## Context Pointers

- **Couch Mode & CAF Receiver**: See [`docs/couch-route-evaluation.md`](file:///c:/Antigravity/familymovienight/docs/couch-route-evaluation.md) for `/couch` bootstrap route, CAF v3 initialization loop, and TV sync.
- **Watchlist Redesign & UI Specs**: See [`docs/watchlist-redesign-plan.md`](file:///c:/Antigravity/familymovienight/docs/watchlist-redesign-plan.md) for Curated Watchlist, Pending Rating Shelf, and Mobile Card layout.
- **Forensics & Incident History**: See [`docs/history-recovery-and-audit-walkthrough.md`](file:///c:/Antigravity/familymovienight/docs/history-recovery-and-audit-walkthrough.md) for database recovery history, LevelDB protobuf decoding, and audit remediation log.

---

## 1. Multi-Project Topology & Deployments

The application spans two distinct Google Cloud / Firebase projects:

| Role | Project ID | Resources | Target Command |
| :--- | :--- | :--- | :--- |
| **Backend & Database** | `family-movie-night-a0ee5` | Firestore (`movienight`), Cloud Functions (`functions/`), Rules | `npx firebase deploy --only functions --project family-movie-night-a0ee5` |
| **Web Frontend / CDN** | `gen-lang-client-0712399561` | Firebase Hosting (Production Web App) | `npx firebase deploy --only hosting --project gen-lang-client-0712399561` |

### Production URL & Passkey
- **Live App**: `https://gen-lang-client-0712399561.web.app/?invite=familypizza`
- **Passkey**: `familypizza`

### Build & Deploy Sequence
```powershell
# 1. Typecheck and build frontend
npm run build

# 2. Deploy frontend to Hosting project
npx firebase deploy --only hosting --project gen-lang-client-0712399561

# 3. If Cloud Functions were modified:
cd functions; npm run build; cd ..
npx firebase deploy --only functions --project family-movie-night-a0ee5
```

---

## 2. Firestore Database Integrity & Security Rules

### Database Instance Name
- **Active Instance**: Always connect to database `movienight`.
- In `src/services/firebase.ts`, use:
  ```typescript
  export const db = getFirestore(app, 'movienight');
  ```
- **Never** call `getFirestore(app)` without `'movienight'` as the second argument. The `(default)` and `movies` database instances were deleted; default calls return `404 NOT_FOUND`.

### Decimal Star Ratings (`doubleValue`)
- Family star ratings permit half-stars (e.g., 3.5, 4.5).
- Firestore REST API represents floating point values as `{"doubleValue": 3.5}` and integers as `{"integerValue": "5"}`.
- Any backup, export, or migration script must handle both `doubleValue` and `integerValue`. Omitting `doubleValue` silently drops decimal ratings.

### Authentication Bypass in Security Rules
- The GCP project `family-movie-night-a0ee5` has Google Cloud Identity Toolkit / Firebase Auth soft-deleted/disabled.
- The web client interacts with Firestore **unauthenticated** at the Firebase Auth level.
- **Rule Requirement**: `firestore.rules` MUST NOT require `request.auth != null` for create, update, or delete operations. Enforce document schema validation (`isValidMovie()`) instead:
  ```javascript
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /movies/{movieId} {
        allow read: if true;
        allow create, update: if isValidMovie();
        allow delete: if true;
      }
      match /metadata/{document} {
        allow read, write: if true;
      }
    }
  }
  ```
- Access control is enforced at the edge by [`src/components/SecurityGateway.tsx`](file:///c:/Antigravity/familymovienight/src/components/SecurityGateway.tsx) using the passkey.

### Releasing Security Rules via REST API
When deploying Firestore rules programmatically via Google Cloud REST API:
- Pass the header: `x-goog-user-project: family-movie-night-a0ee5`.
- Release name target: `projects/family-movie-night-a0ee5/releases/cloud.firestore/movienight`.

---

## 3. Passkey Gateway & Magic Link Behavior

- **Component**: [`src/components/SecurityGateway.tsx`](file:///c:/Antigravity/familymovienight/src/components/SecurityGateway.tsx)
- **URL Param**: `?invite=familypizza`
- **Storage**: Key `family_movie_night_passkey` in `localStorage`.
- **URL Sanitization**: When a user arrives with `?invite=...`, the gateway validates the passkey, persists it, and immediately removes the parameter from the URL using `window.history.replaceState` to prevent query string pollution.
- **Hardware TV Auto-Bypass**: The gateway inspects user agents (`CrKey`, `Android TV`, `SmartTV`, `Large Screen`) and paths (`/couch`, `/tv`). TV devices automatically bypass the PIN prompt to prevent hardware lockouts on unattended screens.

---

## 4. Hardware Safety Net (TV & Chromecast CAF)

Chromecast Ultra, Chromecast with Google TV, and Onn 4K sticks operate under strict memory and GPU constraints. All TV-specific components (`MoviePageTV.tsx`, `CouchView.tsx`, `TrailerModal.tsx`) must follow these rules:

1. **Zero Viewport Units**: Do not use `vh` or `vw` in TV layouts. TV browsers clip and shift during scaling. Use fixed `px` or `100%` inside a fixed container (e.g. `1920x1080`).
2. **Zero `calc()` in TV Layouts**: Pre-calculate pixel offsets or use standard flex/grid positioning.
3. **Overlay Positioning**: Use `absolute` instead of `fixed` for overlays and toasts to prevent clipping by TV viewport edges. Overlays must never cause layout shift on the main canvas.
4. **GPU Shaders & Blurs**: Avoid heavy `filter: blur(...)`. It severely drops framerates on low-end chipsets. Use solid dark gradients with high contrast instead.
5. **No Responsive Prefixes in TV Code**: Do not use Tailwind `md:`, `lg:` classes for TV rendering. Use explicit inline `React.CSSProperties`.
6. **Cast Receiver Boot**: CAF v3 receiver is initialized in `index.html` with hardcoded `CAST_APP_ID`. Bypass Service Worker caching on Chromecast Ultra to avoid stale receiver boot loops.

---

## 5. Mobile & iOS Safari Standards

1. **Viewport & Safe Areas**:
   - `index.html` specifies `viewport-fit=cover` and `user-scalable=no`.
   - Apply `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` to fixed headers, bottom action bars, and floating shelves.
2. **16px Font Zoom Fix**:
   - Mobile Safari automatically zooms the screen when tapping `<input>` elements with `font-size < 16px`.
   - All input fields must carry `text-base` (`font-size: 1rem` / `16px`) on mobile viewports.
3. **Horizontal Lock**:
   - Top-level layout container must retain `overflow-x-hidden` to eliminate horizontal drift when swiping carousels or cards.

---

## 6. Commit & Workflow Policy

- **Always Commit**: Commit clean, working code changes proactively without asking for permission.
- **Commit Message Format**: Use Conventional Commits (`feat(...)`, `fix(...)`, `refactor(...)`, `chore(...)`).
- **Regression Verification**:
  - Run `npx tsc --noEmit` before committing.
  - Verify movie catalog count (100 movies total: 90 watched history, 10 in queue/wishlist).
  - Verify rating maps remain populated when writing or restoring data.
