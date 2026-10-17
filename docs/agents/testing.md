# Browser test isolation

Read this before running Playwright or performing browser checks that add, rate, delete, seed, or change turn/profile data.

## Current boundaries

- `src/services/firebase.ts` reads Vite Firebase environment variables. A localhost page with normal `.env` settings can use the live `movienight` database.
- `tests/movies.spec.ts` includes `uses Quick-Add (+) button to instantly add movie to wishlist`, which calls the real add flow. Other UI actions can update metadata or publish pulse events. Opening the app can also seed data when authenticated and `metadata/config.isSeeded` is absent or false.
- `playwright.config.ts` uses `http://localhost:5173` and can reuse an existing server. Its saved invite code only bypasses the client prompt; it provides no database isolation.
- `vite.config.ts` proxies `/api` to deployed Cloud Functions. Disabling Firebase does not isolate search, AI, email, or other backend calls.
- No Firestore emulator connection or general API-mocking fixture is currently wired into the app/test configuration. Merely starting an emulator does not redirect the client.

## Local-only smoke checks

Use a dedicated terminal and ensure port 5173 is free. If another server owns it, coordinate its use or use a separate test configuration; do not stop an unrelated server or let Playwright reuse it.

From the repository root in PowerShell, start a dedicated Vite process with Firebase initialization explicitly disabled:

```powershell
$taskPreviousFirebaseKey = $env:VITE_FIREBASE_API_KEY
try {
    $env:VITE_FIREBASE_API_KEY = 'undefined'
    npx --no-install vite --host localhost --port 5173 --strictPort
} finally {
    if ($null -eq $taskPreviousFirebaseKey) {
        Remove-Item Env:VITE_FIREBASE_API_KEY -ErrorAction SilentlyContinue
    } else {
        $env:VITE_FIREBASE_API_KEY = $taskPreviousFirebaseKey
    }
}
```

The literal string `'undefined'` is explicitly rejected by `src/services/firebase.ts`, leaving `db` and `auth` null. The process environment takes precedence over Vite env files. This changes neither `.env` nor cloud configuration; stopping Vite restores the prior terminal value through `finally`.

Use a fresh browser context and confirm the console reports `[Firebase] Configuration incomplete. Falling back to local mode.` and that no Firestore/Auth requests occur. If Firebase initializes, stop the check. With the dedicated server still running, a second terminal can run these narrowly selected tests, which do not submit a backend search:

```powershell
npx --no-install playwright test tests/movies.spec.ts --project=chromium --grep 'whitespace-only|focus state' --workers=1
```

Stop the dedicated Vite process when done. This procedure supports local smoke checks only; it does not establish cloud synchronization, service worker behavior, or complete suite success. The procedure was checked against source configuration; record actual browser execution separately.

## Mutating and backend tests

Before running Quick Add or the full suite, supply deterministic local API responses (including `/api/tmdb/search`) and block unexpected backend requests in a test fixture. Pair that with the Firebase-disabled server above and fresh browser state. The existing suite does not yet provide that fixture, so do not run it wholesale under the assumption that local mode isolates every service.

For real Firestore integration checks, use a separately configured disposable test project or explicitly wire the Firestore/Auth emulators into a test-only configuration. Verify the actual client destination before mutations, use disposable fixtures, and clean up only that test data. Do not substitute the production project. Browser API mocks must also account for `page.request` calls in `tests/serverless.spec.ts`; page routing alone is not evidence that these requests are intercepted.

Report which layer was tested: local browser state, mocked API behavior, emulator/test-project integration, or an explicitly authorized live check. Routine verification does not include deployments or live data writes.
