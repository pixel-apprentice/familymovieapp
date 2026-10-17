# Home Screen Layout Polish & Refinement Plan

> [!NOTE]
> **STATUS: IMPLEMENTED & IN PRODUCTION**:
> The layout polish and refinements described in this document were successfully implemented, verified across mobile/desktop, and deployed to production. This document serves as reference for UI architecture and layout specifications.

The goal of this pass was **pure visual polish and layout refinement** for the Home Screen. Following the family's usage philosophy (the app is primarily for **queue browsing, discovery/adding, and rating**, rather than turn-taking ceremony), we eliminated visual clutter, harmonized inconsistent container widths, and optimized vertical screen economy.

---

## Proposed Refinements

### 1. Unified Layout Container Widths (Desktop Polish)
- **Current Issue**: The top header is `max-w-7xl` (1280px), the `MovieList` grid is `max-w-6xl` (1152px), and the controls (`CurrentTurn`, `SearchPanel`, `PendingRatingShelf`, `FilterBar`) are clamped to `max-w-4xl` (896px). This creates a stepped/jagged accordion alignment where the movie posters extend way past the search and filter controls.
- **Refinement**: Harmonize `CurrentTurn`, `SearchPanel`, `PendingRatingShelf`, `FilterBar`, and `MovieList` to share a consistent `max-w-6xl` grid alignment. The entire screen will feel like a unified, cohesive streaming dashboard.

### 2. Streamlined Low-Profile "Current Turn" Strip (Mobile & Desktop)
- **Current Issue**: `CurrentTurn` occupies ~75px of prime vertical space with a redundant second row of large `[J] [S] [M] [D]` buttons right above the `FilterBar` (which has the exact same `[J] [S] [M] [D]` buttons).
- **Refinement**: Condense `CurrentTurn` into an elegant, low-profile single-line status pill strip (`● Simone's Turn` • `Last: 231d ago` • quick dots • `Skip →`). On mobile, this immediately saves ~45px of vertical space, moving the movie queue up.

### 3. De-nested, Integrated Search Bar
- **Current Issue**: `SearchPanel` renders a heavy outer card with its own borders, background, and padding, surrounding an inner input card ("card inside a card").
- **Refinement**: Streamline `SearchPanel` into a clean, floating command bar that integrates smoothly with the hero area without redundant double containers.

### 4. Compact 2x2 Rating Shelf on Mobile
- **Current Issue**: `PendingRatingShelf` stacks member rating stars vertically into 4 separate lines on mobile, pushing the entire queue off the screen.
- **Refinement**: Structure the mobile rating controls into a neat 2-column grid (`Jack` & `Simone` on row 1, `Mom` & `Dad` on row 2) with compact star touch targets, cutting the shelf's vertical footprint in half while improving thumb reachability.

### 5. Mobile Padding & Poster Canvas Optimization
- **Current Issue**: Nested horizontal padding (`px-3` on main + `px-4` on MovieList) burns 56px of horizontal screen width on 390px mobile screens, squeezing the 2-column movie posters.
- **Refinement**: Normalize mobile padding (`px-3` at layout root, `px-0` in inner lists on mobile), granting 16px+ extra width to movie posters so cards render larger, crisper, and more immersive.

### 6. Vertical Cadence & "Above-the-Fold" Poster Visibility
- **Current Issue**: Currently on mobile, users must scroll through 5 separate stacked boxes before seeing the first movie in the queue.
- **Refinement**: Tighten vertical gaps (from `gap-4`/`gap-6` to a balanced `gap-2.5`/`gap-3` on mobile) so the top row of movie posters is visible above the fold immediately upon opening the app.

### 7. Section Separation & Queue Header Elegance
- Add an elegant subtle glass divider between "The Queue" and "Past Watches" (`HistorySection`).
- Harmonize the font weight and badge styling of "THE QUEUE" count and "SMART PICK" button with the refined FilterBar.

---

## Proposed Changes

### [Component Layout & Styling]

#### [MODIFY] [Layout.tsx](file:///c:/Antigravity/familymovienight/src/components/Layout.tsx)
- Harmonize max-width container and normalize inner padding between mobile and desktop.

#### [MODIFY] [CurrentTurn.tsx](file:///c:/Antigravity/familymovienight/src/components/CurrentTurn.tsx)
- Streamline into a sleek, low-profile status strip without redundant large avatar buttons.

#### [MODIFY] [SearchPanel.tsx](file:///c:/Antigravity/familymovienight/src/components/SearchPanel.tsx)
- Align container width to `max-w-6xl` and eliminate redundant nested card padding.

#### [MODIFY] [PendingRatingShelf.tsx](file:///c:/Antigravity/familymovienight/src/components/PendingRatingShelf.tsx)
- Optimize mobile rating stars into a 2x2 compact grid and match `max-w-6xl` container width.

#### [MODIFY] [FilterBar.tsx](file:///c:/Antigravity/familymovienight/src/components/movie-list/FilterBar.tsx)
- Match `max-w-6xl` container width to align flush with the movie grid.

#### [MODIFY] [MovieList.tsx](file:///c:/Antigravity/familymovienight/src/components/MovieList.tsx)
- Optimize mobile horizontal padding and vertical gap rhythm.

#### [MODIFY] [HistorySection.tsx](file:///c:/Antigravity/familymovienight/src/components/movie-list/HistorySection.tsx)
- Add refined subtle section divider above past watches.

---

## Verification Plan

### Automated Tests
- Run `npm run build` to ensure 0 TypeScript or bundle errors.

### Visual & Device Verification
- DevTools MCP mobile viewport test (390×844) to confirm movie posters are immediately visible above the fold and scrolling remains 60fps smooth.
- DevTools MCP desktop viewport test (1280×850) to confirm flush vertical grid alignment between search, filters, and movie cards.
- Live deployment to Firebase Hosting and screenshot capture.
