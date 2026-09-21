import fs from 'fs';
import { execSync } from 'child_process';

const token = execSync('gcloud auth print-access-token', { encoding: 'utf-8' }).trim();
const baseUrl = 'https://firestore.googleapis.com/v1/projects/family-movie-night-a0ee5/databases/movienight/documents';

let allDocs = [];
let pageToken = null;

do {
  let url = `${baseUrl}/movies?pageSize=100`;
  if (pageToken) url += `&pageToken=${pageToken}`;
  const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
  const data = await res.json();
  allDocs = allDocs.concat(data.documents || []);
  pageToken = data.nextPageToken;
} while (pageToken);

console.log(`Fetched ${allDocs.length} movies from live database.`);

const cleaned = allDocs.map(doc => {
  const f = doc.fields || {};
  const obj = {};
  for (const [key, val] of Object.entries(f)) {
    if (val.stringValue !== undefined) obj[key] = val.stringValue;
    else if (val.integerValue !== undefined) obj[key] = parseInt(val.integerValue, 10);
    else if (val.doubleValue !== undefined) obj[key] = val.doubleValue;
    else if (val.booleanValue !== undefined) obj[key] = val.booleanValue;
    else if (val.mapValue !== undefined) {
      obj[key] = {};
      for (const [mk, mv] of Object.entries(val.mapValue.fields || {})) {
        if (mv.integerValue !== undefined) obj[key][mk] = parseInt(mv.integerValue, 10);
        else if (mv.doubleValue !== undefined) obj[key][mk] = mv.doubleValue;
        else if (mv.stringValue !== undefined) obj[key][mk] = mv.stringValue;
      }
    } else if (val.arrayValue !== undefined) {
      obj[key] = (val.arrayValue.values || []).map(v => v.stringValue || v.integerValue);
    }
  }
  return obj;
});

const watched = cleaned.filter(m => m.status === 'watched');
const wishlist = cleaned.filter(m => m.status === 'wishlist');

console.log(`Summary: ${watched.length} watched, ${wishlist.length} in queue/wishlist.`);

fs.writeFileSync('./backup_movies.json', JSON.stringify({
  exportedAt: new Date().toISOString(),
  totalMovies: cleaned.length,
  stats: {
    watched: watched.length,
    wishlist: wishlist.length
  },
  movies: cleaned
}, null, 2));

console.log('✓ backup_movies.json updated with complete database snapshot!');
