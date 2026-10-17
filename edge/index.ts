import { activeDevice, authRoute, checkConfig, clientIp, dependencies, throttle, type Dependencies, type Env } from './auth';
import { body, HttpError, json, sameOrigin } from './http';
import { providerRequest } from './providers';

export function createHandler(makeDependencies = dependencies, provider = providerRequest) {
  return async (request: Request, env: Env): Promise<Response> => {
    const path = new URL(request.url).pathname;
    if (!/^\/(auth|api)(\/|$)/.test(path)) return env.ASSETS.fetch(request);
    try {
      checkConfig(request, env);
      const deps: Dependencies = makeDependencies(env);
      const auth = await authRoute(request, env, deps); if (auth) return auth;
      if (!path.startsWith('/api/')) throw new HttpError(404, 'Endpoint not found.');
      if (!['GET', 'POST'].includes(request.method)) throw new HttpError(405, 'Method not supported.');
      if (request.method === 'POST') sameOrigin(request, env.APP_ORIGIN);
      const session = await activeDevice(request, deps);
      await throttle(deps, 'api-device', session.id, 60);
      await throttle(deps, path.startsWith('/api/tmdb/') ? 'search' : 'provider', session.id, path.startsWith('/api/tmdb/') ? 40 : 10);
      // Establish network identity here as well, before any provider request.
      clientIp(request);
      const input = request.method === 'POST' ? await body(request) : {};
      const response = await provider(request, env, input);
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'private, no-store'); headers.set('X-Content-Type-Options', 'nosniff');
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 503;
      if (status >= 500) console.error(JSON.stringify({ event: 'edge_request_failed', status, path, requestId: crypto.randomUUID() }));
      return json({ error: error instanceof HttpError ? error.message : 'Movie Night is temporarily unavailable. Please retry.' }, status);
    }
  };
}
export default { fetch: createHandler() } satisfies ExportedHandler<Env>;
