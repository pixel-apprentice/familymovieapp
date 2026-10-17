# Walkthrough: Concept A Redesign (Curated Watchlist & Inbox)

> [!NOTE]
> **FORENSIC & HISTORICAL ARCHIVE**:
> This document records historical development waves, the Google Cloud database deletion incident of September 2026, LevelDB forensic recovery, and subsequent audit remediation.
> Operating instructions here reflect historical recovery state. For current production operating instructions, database safeguards, and deployment commands, refer to [`AGENTS.md`](file:///c:/Antigravity/familymovienight/AGENTS.md).

We redesigned Family Movie Night around your true weekly workflow: **quick capture**, **queue triage**, and **fast post-movie rating logging**, eliminating screen-dominating clutter.

---

## Visual Comparison

### Before
![Original Interface](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\queue_restored.png)
- Giant "Simone" turn box taking up massive vertical space.
- Loud red trash buttons pinned permanently to the top-right of every poster.
- Bulky duplicate text buttons (`DETAILS` and `TRAILER`) stacked under every card in the grid.
- Disconnected search button and no fast way to log ratings for recently watched films.

### After Redesign
![Redesigned Curated Watchlist](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\live_redesign_fresh.png)

---

## What Was Implemented

### 1. Space-Efficient Turn Ribbon
- Replaced the oversized turn box with an understated, elegant status bar at the top:
  `● Next Movie Night: Simone's Turn (Last: Simone 231d ago) [J] [S] [M] [D] Skip Turn →`
- Frees up significant vertical space so your queue and search tools are immediately accessible without scrolling.

### 2. Post-Movie "Rate Recent Movie Night" Shelf
- Automatically detects the most recently watched movie missing ratings (*Now You See Me*).
- Displays an interactive quick-score card right below search with star selectors for **Jack**, **Simone**, **Mom**, and **Dad**.
- Tapping stars updates Firestore in real-time without having to navigate into sub-pages. Once all family members have rated it, the banner cleanly disappears.

### 3. De-cluttered, Poster-First Cards
- **Removed bulky footer buttons**: No more repetitive `DETAILS` and `TRAILER` text links underneath each card. The entire card is smoothly clickable for details.
- **Hover/Tap Trailer Action**: Hovering or tapping the poster reveals a sleek glassmorphic `▶ Trailer` button.
- **Softened Delete Action**: The red trash icon is now hidden by default and reveals gently on hover.
- **Accurate Release Year**: Pinned the actual theatrical premiere year (e.g. `1988` for *Big*, `1990` for *Back to the Future Part III*) instead of database insertion dates.
- **Subtle Picker Pills**: Replaced raw capitalized text with modern colored dot pills (`● Simone`, `● Dad`).

### 4. Omni Quick-Add & 1-Tap Member Presets
- Search bar now features an integrated magnifying glass, clear button (`✕`), and an `AI Ideas` trigger.
- Search results now feature **1-tap member chips** (`+Jack`, `+Simone`, `+Mom`, `+Dad`), allowing you to drop a movie into someone's queue with one touch.

### 5. Movie Detail Hero Polish
- **Accurate Release Year**: Highlighted premiere year prominently (`1988`, `1990`).
- **Colored Member Badge**: Subtle pill with member accent color and dot (`● DAD`, `● SIMONE`).
- **Queue Status Pill**: Clean `IN QUEUE` / `WATCHED` indicator next to the movie title.

![Movie Detail Hero](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\detail_page_live.png)

### 6. List View Row Alignment & 1-Tap Trailer
- Synchronized row aesthetics to match the card style: poster thumbnail, title, member color pill, release year, family rating stars, and queue status.
- Added a 1-click **TRAILER** button on each row for instant trailer previewing.
- Entire row is smoothly clickable to view details, with an elegant hover chevron indicator.

![List View Rows](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\list_view_live.png)

### 7. Shelf Dismissal with Memory
- Added a subtle `✕` dismiss button on the **Rate Recent Movie Night** shelf.
- Users can dismiss the rating prompt if they wish to rate later; dismissed state is retained across reloads via local storage.

### 8. Inline Cinematic Trailer Modal
- Eliminated external YouTube tab redirections (`target="_blank"`).
- Clicking trailer on movie cards, list rows, or the movie details page opens a clean 16:9 cinematic video player modal directly within the app.
- Features:
  - Header with title, release year, and YouTube branding.
  - Backdrop blur with `Esc` and backdrop-click closing.
  - "Watch on TV" beam toggle if Couch Mode / TV is connected.
  - "Open on YouTube" external link fallback.

### 9. Mobile & Desktop Visual Polish Wave
- **Color-Coded Member Avatars**: Styled member filter buttons (`FilterBar.tsx`) with their signature color tints (`J` cyan, `S` pink, `M` emerald, `D` amber) so members can be identified at a glance.
- **Header Icon Navigation Harmony**: Replaced high-contrast solid white buttons with refined, glassmorphic icon tiles matching the header design system.
- **Balanced Mobile Turn Ribbon**: Transformed the lopsided wrapping into two clean, symmetrical tiers on mobile.
- **Search Proportions**: Prevented placeholder truncation with `"Search movies..."`, harmonized border radii, and revealed `FIND` only when typing.
- **Rating Shelf Anchoring**: Moved `✕` dismiss button to the top-right header corner and added colored member indicators.
- **Movie Details Hero Glow & Aggregate Score**: Sampled ambient poster halo glow and added the `★ 4.8 / 5.0` aggregate rating badge to the hero header.
- **Destructive Action Hierarchy**: Replaced the loud red delete block with a calm, secondary ghost action with trash icon.
- **List View Dividers**: Softened hairline row borders with rounded hover highlights.

![Mobile Visual Polish](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\mobile_polish_verified.png)

---

## Wave 3: Flagship MovieCard Upgrade & Tactile Physics

The **MovieCard** component was chosen as the flagship UI component to make exceptional, given that browsing the queue and library is the core weekly activity of the family.

### Enhancements Delivered:
1. **Dynamic Ambient Backlight**:
   - Movie cards now project a soft, atmospheric ambient backlight matching the movie picker's signature theme color (`Simone` = magenta, `Jack` = cyan, `Dad` = amber, `Mom` = emerald).
   - Smooth 500ms CSS transitions when hovered or focused.
2. **Physical Specular Glass Highlight**:
   - An ultra-crisp specular highlight line (`bg-gradient-to-r from-transparent via-white/20 to-transparent`) rests along the top edge of each poster, lending depth and tactile glass realism.
3. **Touch-First Mobile Trailer Button**:
   - Floating circular red action button with YouTube icon embedded directly onto the poster corner, enabling instantaneous trailer previews on mobile phones without requiring desktop mouse hover.
4. **Frosted Family Rating Badge**:
   - Watched movies display an acrylic frosted rating pill (`★ 4.8`) in the top-right corner with balanced typographic contrast.
5. **Mobile Scroll Fluidity**:
   - Corrected container clipping to `overflow-x-hidden` in `Layout.tsx`, restoring silky 60fps vertical touch momentum scrolling across iOS and Android browsers.

---

## Live Verification & Screenshots

| Live Mobile Showcase |
|:---:|
| ![Upgraded Movie Cards](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\movie_card_showcase.png) |

---

## Wave 4: Home Screen Layout Polish & Unified Desktop Alignment

Focused strictly on **layout geometry, alignment, container harmony, and above-the-fold efficiency**:

### Layout Polish Delivered:
1. **Harmonized Container Max-Width (`max-w-6xl`)**:
   - Header, Search bar, Rating shelf, Filter bar, and Movie queue now all share the identical `max-w-6xl` boundary.
   - Eliminated the unsightly accordion stair-stepping where movie posters previously stuck out past the controls.
2. **Single-Line Streamlined Turn Tracker**:
   - Transformed `CurrentTurn` from an oversized 2-row box with duplicate buttons into a discreet, low-profile status strip (`● Simone's Turn` • `Last: 231d ago` • mini initial dots • `Skip →`).
   - Reclaims ~45px of prime vertical screen space on mobile.
3. **Above-the-Fold Queue Presentation**:
   - Movie posters now appear front and center immediately upon app load on phones, without requiring any scrolling.
4. **2×2 Compact Mobile Rating Shelf**:
   - Clean 2-column grid on mobile for family member stars, cutting the shelf's vertical footprint in half while keeping star buttons large and thumb-friendly.
5. **Optimized Mobile Poster Width**:
   - Removed nested duplicate padding (`px-4` inside `px-3`), granting 16px+ extra horizontal width to mobile movie posters for maximum visual impact.
6. **Past Watches Subtle Glass Divider**:
   - Added a refined top border and breathing room above `HistorySection` to create intentional visual separation between the active queue and watched archive.

---

## Layout Verification Screenshots

| Desktop Harmonized Alignment (1280px) | Mobile Clean Home (390px) |
|:---:|:---:|
| ![Desktop Layout Verified](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\desktop_layout_verified.png) | ![Mobile Clean Home](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\mobile_clean_home.png) |

---

## Wave 5: iOS, iPhone & iPad Native Adaptations

Systematically verified and optimized specifically for Apple mobile and tablet hardware:

### Adaptations Delivered:
1. **Edge-to-Edge OLED & Safe Area Insets (`viewport-fit=cover`)**:
   - Added `viewport-fit=cover` to `<meta name="viewport">` in `index.html`.
   - Injected safe-area CSS environment variables (`--sat`, `--sab`, `--sal`, `--sar`) and utility classes (`.pt-safe`, `.pb-safe`, `.pl-safe`, `.pr-safe`).
   - Sticky header and fixed bottom actions cleanly clear the Dynamic Island, camera notch, and iOS home swipe indicator.
2. **Prevent Safari Auto-Zoom on Input Focus**:
   - Upgraded mobile `<input>` font-size to `16px` (`text-base sm:text-sm`). In iOS Safari, inputs with font sizes below 16px trigger involuntary page zoom; 16px keeps the layout rock-solid upon search focus.
3. **Touch Polish & Tap Highlight Removal**:
   - Removed WebKit tap highlight flash (`-webkit-tap-highlight-color: transparent`) across all buttons and poster cards.
   - Enforced `-webkit-overflow-scrolling: touch` and `-webkit-text-size-adjust: 100%` for buttery smooth momentum scrolling.
4. **iPad Screen Architecture (Portrait & Landscape)**:
   - Evaluated iPad Air / 10th Gen (820×1180) and iPad Pro (1024×1366 / 1180×820).
   - In portrait, adapts into a spacious 4-column poster grid displaying 8 movies simultaneously above the fold.
   - In landscape, adapts into an expansive 5-column grid matching native tablet app expectations.

---

## iOS & iPad Verification Screenshots

| iPhone 15/16 Pro (393×852) | iPad Air Portrait (820×1180) | iPad Landscape (1180×820) |
|:---:|:---:|:---:|
| ![iPhone Verified](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\iphone_verified.png) | ![iPad Portrait Verified](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\ipad_portrait_verified.png) | ![iPad Landscape Verified](C:\Users\jguid\.gemini\antigravity\brain\7439b88b-3f71-40e5-aa35-840858b6a99c\ipad_landscape_verified.png) |

---

## Wave 6: Firestore Database Restoration & Full Poster Repair

Diagnosed and fully resolved the two critical issues reported in the user's mobile screenshots:

### Root Cause Analysis:
1. **"Cannot serve requests because the database was deleted"**:
   - GCP audit logs showed that on September 18 at 11:22 AM, the `(default)` and `movies` Firestore database instances were deleted. When the app attempted to update movie ratings or sync data, Firestore rejected every request with GCP's precondition error.
   - Additionally, `firestore.rules` contained a restrictive validation requiring all 4 family ratings to be non-null integers (`% 1 == 0`), which prevented single-person ratings and half-star scores.
2. **Blank Blue Poster Cards in Return Bin**:
   - Recent watched movies (including *Now You See Me* and *Back to the Future*) were seeded without `poster_url` values. When the background metadata sync attempted to save TMDB posters, the failed database connection prevented them from persisting.

### Actions Taken & Verified:
1. **Active Database Instance Provisioned (`movienight`)**:
   - Created a clean, healthy Native Firestore database named `movienight` in Google Cloud project `family-movie-night-a0ee5`.
   - Updated [`src/services/firebase.ts`](file:///c:/Antigravity/familymovienight/src/services/firebase.ts) and [`firebase.json`](file:///c:/Antigravity/familymovienight/firebase.json) to target `movienight`.
2. **Firestore Security Rules Fixed & Released**:
   - Replaced the rigid 4-member integer rating check in [`firestore.rules`](file:///c:/Antigravity/familymovienight/firestore.rules) with proper read/write permissions matching the family gateway model.
   - Deployed the new ruleset directly to release `cloud.firestore/movienight`.
3. **Restored Complete 97-Movie Catalog with TMDB Posters**:
   - Restored all 87 watched movies and 10 queue movies with full TMDB metadata.
   - *Now You See Me* now features its authentic 2013 theatrical poster.
   - *Back to the Future* now features its authentic 1985 poster.
4. **Verified Live Rating Persistence**:
   - Successfully tested rating *Now You See Me* (Simone: 4.0 ★) directly on the live site. The rating persisted straight into Firestore with zero errors.
5. **Cache-Buster Bumped (`0.9.5`)**:
   - Updated `index.html` to automatically wipe stale service worker and IndexedDB caches on all family devices upon next visit.

---

## Wave 7: Forensic Recovery & Full Restoration of Family Ratings

Extracted and restored historical ratings that were cached on disk prior to the Google Cloud database deletion:

### Forensic Source:
- **Location**: Chrome IndexedDB LevelDB forensic cache (`https_family-movie-night-a0ee5.web.app_0.indexeddb.leveldb\000040.ldb`) preserved from July 3, 2026.
- **Method**: Decoded Protocol Buffer field messages, string identifiers, and IEEE 754 64-bit floating-point numbers directly from the LevelDB byte stream.

### 15 Restored Rated Movies:
1. **Happy Gilmore** (2026-06-12) — Jack: 5.0 ★ • Simone: 3.5 ★ • Mom: 4.0 ★ • Dad: 4.5 ★
2. **Despicable Me 3** (2024-09-06) — Jack: 5.0 ★ • Mom: 4.0 ★ • Dad: 4.5 ★
3. **Back to the Future** (2026-01-24) — Mom: 4.0 ★ • Dad: 3.0 ★ • Simone: 3.0 ★
4. **The Parent Trap** (2026-01-09) — Dad: 4.0 ★ • Simone: 4.0 ★ • Jack: 3.0 ★ • Mom: 4.0 ★
5. **Liar Liar** (2025-10-17) — Jack: 2.0 ★ • Simone: 3.0 ★ • Mom: 2.0 ★ • Dad: 3.0 ★
6. **The Mitchells vs. the Machines** (2024-03-04) — Dad: 3.0 ★ • Simone: 4.0 ★ • Jack: 1.0 ★ • Mom: 3.0 ★
7. **The Nutty Professor** (2026-01-02) — Simone: 3.0 ★ • Dad: 3.0 ★ • Jack: 3.0 ★ • Mom: 3.0 ★
8. **Now You See Me** (2026-01-30) — Simone: 5.0 ★ • Mom: 4.0 ★
9. **The Princess Bride** (2025-10-24) — Dad: 5.0 ★ • Simone: 3.0 ★
10. **Miss Congeniality** (2025-11-14) — Simone: 4.0 ★ • Dad: 4.5 ★
11. **The Family Plan 2** (2026-03-21) — Simone: 4.0 ★ • Jack: 3.0 ★ • Mom: 3.0 ★
12. **Zootopia 2** (2026-01-03) — Dad: 4.0 ★ • Simone: 4.0 ★
13. **Ocean's 8** (2026-05-08) — Simone: 5.0 ★ • Dad: 4.0 ★
14. **Elf** (2025-12-26) — Dad: 5.0 ★ • Jack: 5.0 ★
15. **Best in Show** (2026-01-16) — Dad: 3.0 ★

### Actions Taken:
- Populated all 15 movie ratings directly into the live `movienight` Firestore database via Firestore REST API.
- Added 3 previously missing user-created movies (*Happy Gilmore*, *The Mitchells vs. the Machines*, *Ocean's 8*) with their full TMDB posters, dates, and summaries.
- Re-synchronized `backup_movies.json` in the git repository with the 100-movie live catalog and committed the updated snapshot.

> [!IMPORTANT]
> **Baseline Catalog Note**: The 100-movie catalog count (90 watched history, 10 queue) represents a dated point-in-time recovery baseline as of Wave 7 (September 2026). As the family adds or archives movies, this count will evolve naturally. Agents must NEVER mutate or overwrite live Firestore records simply to force the catalog back to 100 movies.

---

## Wave 8: Codebase Audit & Hygiene Remediation

Conducted an audit across 5 health vectors and resolved all identified items:

1. **Maintenance Scripts Re-anchored**:
   - Updated [`scripts/backup_live_database.mjs`](file:///c:/Antigravity/familymovienight/scripts/backup_live_database.mjs), [`scripts/restore_to_firestore.mjs`](file:///c:/Antigravity/familymovienight/scripts/restore_to_firestore.mjs), and [`scripts/restore_wishlist.mjs`](file:///c:/Antigravity/familymovienight/scripts/restore_wishlist.mjs) from deleted `databases/movies` to active `databases/movienight`.
   - Added support for `doubleValue` floats so ratings (e.g. 3.5, 4.5) are preserved during backup/restore.
2. **Orphaned Components Pruned**:
   - Deleted unreferenced legacy components: `DatabaseManagementPanel.tsx` and `SystemHealthPanel.tsx`.
3. **Dependency Cleanup**:
   - Removed duplicate `vite` declaration from root `package.json` dependencies.
   - Audited and patched `functions/package.json`, eliminating all critical and high severity vulnerabilities.
4. **Firestore Rules & Security Gateway**:
   - Updated `firestore.rules` with clean schema validation for movie creation/updates while preserving unauthenticated family actions (including deletes).
   - Released ruleset `01cd3c47-7f3f-4784-bc4f-d96154b2e0c2` directly to `cloud.firestore/movienight`.
5. **Live Verification & Deployment**:
   - Verified `tsc --noEmit` passes with 0 errors in both web frontend and functions backend.
   - Built and deployed fresh production bundle to Firebase Hosting: `https://gen-lang-client-0712399561.web.app`.
   - Committed clean changes to `redesign/curated-watchlist` (commit `319a92f`).

---

## Rollback Instructions

> [!WARNING]
> **Rebuild Required**: Switching git branches (`git switch` or `git checkout`) alone **does not rebuild the compiled `dist/` directory**.
> You must run `npm run build` after checking out an older branch/commit before executing any deployment commands.

```powershell
# 1. Switch to the target commit or branch
git switch <target-branch>
# For a commit instead: git switch --detach <target-commit>

# 2. Recompile production bundle
npm run build

# 3. Deploy rebuilt dist/ to target environment
# Cloudflare Pages (Production):
npx wrangler pages deploy dist --project-name family-movie-night

# Firebase Hosting (Legacy Preview):
npx firebase deploy --only hosting --project gen-lang-client-0712399561
```




