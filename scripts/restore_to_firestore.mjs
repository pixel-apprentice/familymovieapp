import fs from 'fs';
import { execSync } from 'child_process';

const token = execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
const backup = JSON.parse(fs.readFileSync('./backup_movies.json', 'utf-8'));

console.log(`Starting restore of ${backup.movies.length} movies to Firestore (database: movies)...`);

const baseUrl = 'https://firestore.googleapis.com/v1/projects/family-movie-night-a0ee5/databases/movies/documents';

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

// 2. Restore all 87 movies
let count = 0;
for (const movie of backup.movies) {
  let picker = movie.picker;
  if (picker.includes('Family')) picker = 'Family';
  if (picker === 'Lauren' || picker === 'Mom') picker = 'Mom';

  const moviePayload = {
    fields: {
      title: { stringValue: movie.title },
      date: { stringValue: movie.date },
      pickedBy: { stringValue: picker },
      status: { stringValue: 'watched' },
      ratings: { mapValue: { fields: {} } }
    }
  };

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
