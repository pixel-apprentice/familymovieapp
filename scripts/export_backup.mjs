import fs from 'fs';

const raw = fs.readFileSync('./src/utils/seedData.ts', 'utf-8');
const lines = raw.split('\n');
const movies = [];

for (const line of lines) {
  const m = line.match(/{\s*date:\s*["']([^"']+)["'],\s*title:\s*["']([^"']+)["'],\s*picker:\s*["']([^"']+)["']\s*}/);
  if (m) {
    movies.push({
      date: m[1],
      title: m[2],
      picker: m[3]
    });
  }
}

fs.writeFileSync('./backup_movies.json', JSON.stringify({
  exportedAt: new Date().toISOString(),
  totalMovies: movies.length,
  movies: movies
}, null, 2));

console.log(`Successfully backed up ${movies.length} movies to backup_movies.json`);
