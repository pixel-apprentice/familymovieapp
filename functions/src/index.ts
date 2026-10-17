import { onRequest } from 'firebase-functions/v2/https';

// Deploy only at the coordinated cutover described in docs/trusted-device-implementation.md.
// The application API now lives in the Pages advanced-mode Worker. Keeping this
// tombstone closes the old public URL without proxying credentials across clouds.
export const api = onRequest({ region: 'us-east1', invoker: 'public' }, (_request, response) => {
  response.set('Cache-Control', 'no-store');
  response.status(410).json({ code: 'LEGACY_API_RETIRED', error: 'Use the current Movie Night application.' });
});
