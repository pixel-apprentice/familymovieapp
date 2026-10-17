# Domain Models & Core Concepts

This document outlines the core domain concepts, entities, and conventions for Family Movie Night.

---

## 1. Domain Entities

### Movie
Represented in TypeScript by `Movie` ([`src/types/movie.ts`](file:///c:/Antigravity/familymovienight/src/types/movie.ts)) and stored in Firestore collection `movies` in database `movienight`:
- `id`: Alphanumeric unique string ID.
- `title`: Movie title string.
- `year`: Theatrical release year (number or string).
- `poster_url`: Full image URL (typically from TMDB CDN `https://image.tmdb.org/t/p/...`).
- `overview`: Synopsis / plot summary.
- `genres`: Array of genre names.
- `picked_by`: Name of the family member who added/selected the movie (`'Jack' | 'Simone' | 'Mom' | 'Dad'`).
- `watched`: Boolean flag. `false` indicates movie is in the **Queue / Wishlist**; `true` indicates it is in **Past Watches (History)**.
- `date_watched`: ISO string (or date string) when the movie was watched.
- `ratings`: Map of family member names to numeric star ratings (`Record<string, number>`).
  - Permitted values: 1.0 to 5.0 with half-star increments (`1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0`).
  - Half-star ratings are represented in Firestore REST JSON as `doubleValue` (e.g. `{"doubleValue": 3.5}`). Integers are `integerValue` (e.g. `{"integerValue": "5"}`).
- `trailer_url` / `trailerKey`: YouTube video ID or full embed URL for the theatrical trailer.

### Family Member Profiles
Canonical family members:
- **Jack** (Color accent: Blue `#3b82f6`)
- **Simone** (Color accent: Pink/Purple `#ec4899`)
- **Mom** (Color accent: Amber/Orange `#f59e0b`)
- **Dad** (Color accent: Emerald/Green `#10b981`)

### Turn Rotation
- Stored in Firestore doc `metadata/turn` or managed locally. Tracks whose turn it is next to pick a movie.
- UI features a compact status ribbon allowing turn skipping or manual assignment.

### Pulse Events
- Stored in Firestore doc `metadata/pulse`.
- Lightweight real-time notifications shared across family devices (e.g., "Simone added Inside Out 2 to the queue").

---

## 2. Access Control Model

1. **Edge Auth (Cloudflare Zero Trust)**:
   - Live URL: `https://movies.guiditta.net`
   - Gated via Google OAuth / OTP against an approved family email whitelist.
   - Long-lived session policy (180 days).

2. **Client-side Passkey Gateway (`SecurityGateway` in `src/App.tsx`)**:
   - Invite code verification for standalone devices or links.
   - Default code: `familypizza` (configurable via `VITE_FAMILY_INVITE_CODE`).
   - Persisted in browser `localStorage` under key `fmn_invite_code`.
   - Hostname auto-bypass: When running on `movies.guiditta.net`, `SecurityGateway` automatically sets `fmn_invite_code` and authorizes.
   - Magic link bypass: Query parameter `?invite=familypizza` authorizes and sanitizes the URL quietly.

3. **Database Security (`firestore.rules`)**:
   - GCP Project `family-movie-night-a0ee5` has Firebase Auth disabled / soft-deleted.
   - Web client connects unauthenticated at Firebase Auth level.
   - Firestore security rules enforce document schema integrity via `isValidMovie()` and allow unauthenticated reads and mutations.
