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

The rating toggle in `movieService.calculateNewRating` cycles a selected whole star to its half-star and then `0` to clear it. Ratings can therefore include `0.5` and `0`; preserve these and all existing half-stars. Candidate Firestore rules enforce half-star steps from zero to five; they have not yet been deployed. Backups must retain both REST `doubleValue` and `integerValue` representations without filling missing member entries.

### Family Member Profiles
`FamilyProfile` has string `id`, `name`, and `color` fields. Defaults are Jack, Simone, Mom, and Dad; use [`DEFAULT_PROFILES`](../../src/constants/settings.ts) for the current colors rather than copying them into another configuration. Profiles can be updated at runtime.

### Turn Rotation
[`useFirebaseData`](../../src/contexts/useFirebaseData.ts) reads and writes `profiles` and `currentTurnIndex` in `metadata/config`. The index selects the current profile. Historical `isSeeded` is preserved but no longer drives startup seeding, and client rules prohibit changing it. Historical fixtures live outside the client in `scripts/admin/`. Missing or lost authorization gates the app; browser persistence does not grant access.

### Pulse Events
`metadata/pulse` holds the latest shared notification, not an event-history collection. `PulseEvent` in `src/types/movie.ts` defines the fields. The hook adds a timestamp, displays events younger than five seconds, and skips publication in local mode. A retained `target: 'tv'` value does not imply that the retired Cast receiver still exists.

---

## 2. Access Control Model

See [AGENTS.md](../../AGENTS.md#3-access-control--security-model) and the [implementation handoff](../trusted-device-implementation.md). Current source uses private edge sessions, in-memory Firebase Auth, and `family_device` claims. Owner email elevation is separate from shared-family device trust. The old invite-code gateway was removed; production still requires coordinated migration.
