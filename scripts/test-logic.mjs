// Pure display rules: average ratings (half stars, 0 = cleared) and history order.
// No network, no Firebase, no browser.  Run: npm run test:logic
import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

await build({ entryPoints: ['src/constants/movies.ts'], bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', outfile: '.test-build/movies-logic.mjs', logLevel: 'error' });
const {
  calculateAverageRating,
  sortMoviesByDate,
  getWatchedMovies,
  getPosterUrl,
  getWatchHistory,
  getWatchCount,
  buildRewatchUpdate,
  removeWatchDateFromHistory,
  POSTER_BASE_URL,
  POSTER_HD_URL,
} = await import('../.test-build/movies-logic.mjs?' + Date.now());

const movie = (over) => ({ id: over.title, title: 'x', status: 'watched', pickedBy: 'Mom', ratings: {}, ...over });

test('average rating keeps half stars and rounds to one decimal', () => {
  assert.equal(calculateAverageRating({ Mom: 3.5, Dad: 4 }), 3.8);
  assert.equal(calculateAverageRating({ Mom: 0.5 }), 0.5);
  assert.equal(calculateAverageRating({ Mom: 5, Dad: 4.5, Jack: 4 }), 4.5);
  assert.equal(calculateAverageRating({ a: 1, b: 2, c: 2 }), 1.7);
});

test('a cleared rating (0) and missing members do not drag the average down', () => {
  assert.equal(calculateAverageRating({ Mom: 4, Dad: 0 }), 4);
  assert.equal(calculateAverageRating({ Mom: 0, Dad: 0 }), 0);
  assert.equal(calculateAverageRating({}), 0);
  assert.equal(calculateAverageRating(undefined), 0);
});

test('non-numeric ratings from legacy records are ignored', () => {
  assert.equal(calculateAverageRating({ Mom: '5', Dad: 3, Jack: null }), 3);
});

test('history sorts newest first and puts unknown or missing dates last', () => {
  const list = [
    movie({ title: 'old', date: '2024-01-05' }),
    movie({ title: 'unknown', date: 'Unknown' }),
    movie({ title: 'new', date: '2026-10-31' }),
    movie({ title: 'missing' }),
    movie({ title: 'mid', date: '2025-06-01' }),
  ];
  const order = [...list].sort(sortMoviesByDate).map((m) => m.title);
  assert.deepEqual(order.slice(0, 3), ['new', 'mid', 'old']);
  assert.deepEqual(new Set(order.slice(3)), new Set(['unknown', 'missing']));
});

test('watched list excludes the wishlist and is in history order', () => {
  const list = [
    movie({ title: 'want', status: 'wishlist', date: '2026-11-01' }),
    movie({ title: 'a', date: '2025-01-01' }),
    movie({ title: 'b', date: '2026-01-01' }),
  ];
  assert.deepEqual(getWatchedMovies(list).map((m) => m.title), ['b', 'a']);
});

test('poster URLs: TMDB paths get the CDN prefix, full URLs and blanks pass through', () => {
  assert.equal(getPosterUrl('/abc.jpg'), POSTER_BASE_URL + '/abc.jpg');
  assert.equal(getPosterUrl('/abc.jpg', true), POSTER_HD_URL + '/abc.jpg');
  assert.equal(getPosterUrl('https://example.org/p.jpg', true), 'https://example.org/p.jpg');
  assert.equal(getPosterUrl(undefined), '');
  assert.equal(getPosterUrl(''), '');
});

test('rewatch helpers preserve original watch date, sort newest first, and prevent same-day duplicates', () => {
  const legacyWatched = movie({ title: 'Red One', status: 'watched', date: '2024-12-20' });
  assert.deepEqual(getWatchHistory(legacyWatched), ['2024-12-20']);
  assert.equal(getWatchCount(legacyWatched), 1);

  const firstRewatch = buildRewatchUpdate(legacyWatched, '2026-11-21');
  assert.equal(firstRewatch.alreadyRecorded, false);
  assert.equal(firstRewatch.date, '2026-11-21');
  assert.deepEqual(firstRewatch.watchHistory, ['2026-11-21', '2024-12-20']);

  const rewatchedMovie = { ...legacyWatched, ...firstRewatch };
  assert.equal(getWatchCount(rewatchedMovie), 2);

  const duplicateSameDay = buildRewatchUpdate(rewatchedMovie, '2026-11-21');
  assert.equal(duplicateSameDay.alreadyRecorded, true);
  assert.deepEqual(duplicateSameDay.watchHistory, ['2026-11-21', '2024-12-20']);

  const backdated = buildRewatchUpdate(rewatchedMovie, '2025-12-24');
  assert.equal(backdated.alreadyRecorded, false);
  assert.equal(backdated.date, '2026-11-21');
  assert.deepEqual(backdated.watchHistory, ['2026-11-21', '2025-12-24', '2024-12-20']);

  const afterRemove = removeWatchDateFromHistory({ ...rewatchedMovie, ...backdated }, '2026-11-21');
  assert.equal(afterRemove.date, '2025-12-24');
  assert.deepEqual(afterRemove.watchHistory, ['2025-12-24', '2024-12-20']);
});
