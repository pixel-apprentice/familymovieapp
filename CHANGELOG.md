# Changelog

All notable changes to this project will be documented in this file.

## [0.9.5] - 2026-10-17

### Decommissioned & Refactored
- **Decommissioned TV Couch Mode & Cast SDK**: Removed Google Cast CAF v3 receiver, `CastButton`, `useCast`, `MoviePageTV`, `CouchPage`, and TV synchronization hooks in favor of the mobile/desktop Web PWA.
- **Edge Security Migration**: Configured production deployment to Cloudflare Pages (`movies.guiditta.net`) protected by Cloudflare Zero Trust Access with family email whitelist and 180-day session lifetime.
- **Multi-Agent Architecture Documentation**: Established authoritative `AGENTS.md`, handoff procedures in `HANDOFF.md`, and local markdown task specifications in `docs/agents/`.

## [0.9.4] - 2026-09-21

### Added
- **Curated Watchlist & Inbox Redesign**: Low-profile turn status ribbon, above-the-fold movie queue presentation, and 2x2 compact mobile rating shelf.
- **Pending Rating Shelf**: Real-time quick-scoring shelf for recently watched films missing family ratings.
- **iOS Safari Adaptations**: Full OLED safe-area inset support (`viewport-fit=cover`), touch highlight reset, and 16px input font sizing preventing mobile auto-zoom.
- **Forensic Rating Restoration**: Decoded historical half-star ratings from IndexedDB LevelDB backups following the Google Cloud database incident; provisioned Native Firestore database `movienight` and updated security rules for decimal (`doubleValue`) rating preservation.

## [0.9.0] - 2026-03-09

### Added
- **Couch Mode (Native Casting)**: Fully implemented a native Google Cast integration. Users can now launch the app directly to a Chrome/Google/Samsung Smart TV.
- **Instant Mirroring**: Hand-built a Firestore-driven real-time synchronized state. Navigation and view modes are instantly shared between the phone and the TV.
- **Cinematic TV UI**: Added a widescreen-optimized, non-interactive visual mode when the app is rendered on a TV.
- **Fallback Media Stream**: Dynamic image broadcasting feature for the default Cast receiver.
- **AI Party Pack Integration**: Upgraded to the `gemini-flash-latest` model for improved AI content generation.

### Changed
- **Unified Controls**: Consolidated display options and visual settings into a central contextual navigation bar.
- **Search Re-ranking**: Deterministic exact-title sorting overriding fuzzy TMDB match results.

### Fixed
- Fixed trailing edge case UI issues involving touch-delay on mobile Safari.
- Resolved trailing navigation issues with `MovieDetailPage`.
