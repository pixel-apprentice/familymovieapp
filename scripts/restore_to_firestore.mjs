import fs from 'fs';
import { execSync } from 'child_process';

const token = execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
const backup = JSON.parse(fs.readFileSync('./backup_movies.json', 'utf-8'));

console.log(`Starting restore of ${backup.movies.length} movies to Firestore (database: movienight)...`);

const baseUrl = 'https://firestore.googleapis.com/v1/projects/family-movie-night-a0ee5/databases/movienight/documents';

// 1. Restore metadata/config
const configPayload = {
  fields: {
    isSeeded: { booleanValue: true },
    currentTurnIndex: { integerValue: "0" },
    profiles: {
      arrayValue: {
        values: [
          { mapValue: { fields: { id: { stringValue: 'Jack' }, name: { stringValue: 'Jack' }, color: { stringValue: '#60a5fa' } } } },
          { mapValue: { fields: { id: { stringValue: 'Simone' }, name: { stringValue: 'Simone' }, color: { stringValue: '#f472b6' } } } },
          { mapValue: { fields: { id: { stringValue: 'Mom' }, name: { stringValue: 'Mom' }, color: { stringValue: '#34d399' } } } },
          { mapValue: { fields: { id: { stringValue: 'Dad' }, name: { stringValue: 'Dad' }, color: { stringValue: '#fbbf24' } } } }
        ]
      }
    }
  }
};

const configRes = await fetch(`${baseUrl}/metadata/config`, {
  method: 'PATCH',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(configPayload)
});

if (!configRes.ok) {
  throw new Error(`Failed to restore config: ${configRes.status} ${await configRes.text()}`);
}
console.log('✓ metadata/config successfully written!');

// 2. Restore all movies
let count = 0;
for (const movie of backup.movies) {
  let picker = movie.pickedBy || movie.picker || 'Family';
  if (picker.includes('Family')) picker = 'Family';
  if (picker === 'Lauren' || picker === 'Mom') picker = 'Mom';

  const ratingFields = {};
  if (movie.ratings && typeof movie.ratings === 'object') {
    for (const [member, score] of Object.entries(movie.ratings)) {
      if (Number.isInteger(score)) {
        ratingFields[member] = { integerValue: score.toString() };
      } else if (typeof score === 'number') {
        ratingFields[member] = { doubleValue: score };
      }
    }
  }

  const fields = {
    title: { stringValue: movie.title },
    date: { stringValue: movie.date || '' },
    pickedBy: { stringValue: picker },
    status: { stringValue: movie.status || 'watched' },
    ratings: { mapValue: { fields: ratingFields } }
  };

  if (movie.poster_url) fields.poster_url = { stringValue: movie.poster_url };
  if (movie.summary) fields.summary = { stringValue: movie.summary };
  if (movie.trailerKey) fields.trailerKey = { stringValue: movie.trailerKey };
  if (movie.tmdbId) fields.tmdbId = { integerValue: movie.tmdbId.toString() };
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    fields.genres = { arrayValue: { values: movie.genres.map(g => ({ stringValue: g })) } };
  }

  const moviePayload = { fields };

  const res = await fetch(`${baseUrl}/movies`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(moviePayload)
  });

  if (!res.ok) {
    console.error(`Failed on movie ${movie.title}: ${res.status} ${await res.text()}`);
  } else {
    count++;
  }
}

console.log(`✓ Finished restoring ${count} of ${backup.movies.length} movies!`);
