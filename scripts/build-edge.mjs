import { build } from 'esbuild';
import fs from 'node:fs';
await build({ entryPoints: ['edge/index.ts'], bundle: true, format: 'esm', platform: 'browser', target: 'es2022', outfile: 'dist/_worker.js', sourcemap: false });
fs.writeFileSync('dist/_routes.json', JSON.stringify({ version: 1, include: ['/auth', '/auth/*', '/api', '/api/*'], exclude: [] }, null, 2));
// Private history and credential material must never be a deployable asset.
const forbidden = ['Now You See Me', 'The Nutty Professor', 'BEGIN PRIVATE KEY', 'historical-seed-data', 'seedData'];
function inspect(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const path = dir + '/' + entry.name;
    if (entry.isDirectory()) inspect(path);
    else if (/\.(js|json|html|map)$/.test(path)) {
      const content = fs.readFileSync(path, 'utf8');
      for (const term of forbidden) if (content.includes(term)) throw new Error('Private seed/key marker in build output: ' + path);
    }
  }
}
inspect('dist');
console.log('Pages Worker, invocation routes, and public-bundle privacy check completed.');
