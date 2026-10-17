# Domain Models & Core Concepts

Read this when changing movie data, profiles, turn rotation, or synchronization. The source references below define the current contracts; this guide explains their meaning.

---

## 1. Domain Entities

### Movie
[`Movie`](../../src/types/movie.ts) is stored in the `movies` collection of database `movienight`.

| Field | Contract and meaning |
| :--- | :--- |
| `id` | Required string; Firestore document identity. Do not assume numeric IDs. |
| `title` | Required string. |
| `status` | Required string, either `'wishlist'` or `'watched'`; separates the queue from history. |
| `pickedBy` | Required string identifying the picker; can also be `'Family'`. |
| `ratings` | Required `Record<string, number>` keyed by profile ID; an empty map or missing member entry represents ratings not yet supplied. |
| `date` | Optional string; marking watched uses `YYYY-MM-DD`, and the add form can store `'Unknown'`. Preserve existing date strings. |
| `tmdbId` | Optional string holding the external TMDB identity. |
| `releaseYear` | Optional number for release year. |
| `poster_url`, `summary`, `trailerKey` | Optional strings for poster URL, synopsis, and YouTube video key. |
| `genres` | Optional array of genre-name strings. |

TMDB responses have their own field names (`overview`, `release_date`, etc.); map them to `Movie` rather than storing an assumed alternate schema. See the [add form](../../src/components/add-movie/useAddMovieForm.ts) and [movie service](../../src/services/movieService.ts).

The rating toggle in `movieService.calculateNewRating` cycles a selected whole star to its half-star and then `0` to clear it. Ratings can therefore include `0.5` and `0`; preserve these and all existing half-stars. TypeScript and the current title-only Firestore validation do not enforce a numeric rating range. Backups must retain both REST `doubleValue` and `integerValue` representations without filling missing member entries.

### Family Member Profiles
`FamilyProfile` has string `id`, `name`, and `color` fields. Defaults are Jack, Simone, Mom, and Dad; use [`DEFAULT_PROFILES`](../../src/constants/settings.ts) for the current colors rather than copying them into another configuration. Profiles can be updated at runtime.

### Turn Rotation
[`useFirebaseData`](../../src/contexts/useFirebaseData.ts) reads and writes `profiles` and `currentTurnIndex` in `metadata/config`. The index selects the current profile. [`useDatabaseSeed`](../../src/hooks/useDatabaseSeed.ts) also uses `isSeeded` in that document; this is a seeding control, not a turn field. Local mode uses browser persistence instead of Firestore.

### Pulse Events
`metadata/pulse` holds the latest shared notification, not an event-history collection. `PulseEvent` in `src/types/movie.ts` defines the fields. The hook adds a timestamp, displays events younger than five seconds, and skips publication in local mode. A retained `target: 'tv'` value does not imply that the retired Cast receiver still exists.

---

## 2. Access Control Model

See [AGENTS.md](../../AGENTS.md#3-access-control--security-model) for the authoritative access runbook and the distinction between reported Cloudflare settings, the client gateway, and Firestore rules. `SecurityGateway` lives in `src/App.tsx` and stores `fmn_invite_code`; it is not a database authorization boundary.
