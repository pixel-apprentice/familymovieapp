export async function apiFetch(input: string | URL, init: RequestInit = {}) {
  const url = String(input);
  if (!url.startsWith('/') || url.startsWith('//')) throw new Error('Use the same-origin Movie Night API.');
  const headers = new Headers(init.headers);
  if ((init.method || 'GET').toUpperCase() !== 'GET') {
    headers.set('Content-Type', 'application/json'); headers.set('X-FMN-Request', '1');
  }
  const response = await globalThis.fetch(url, { ...init, headers, credentials: 'same-origin', cache: 'no-store', signal: init.signal || AbortSignal.timeout(30000) });
  if (response.status === 401 && url.startsWith('/api/') && !url.startsWith('/api/admin/')) window.dispatchEvent(new Event('fmn:authorization-lost'));
  return response;
}
export async function authRequest<T>(path: string, input: Record<string, unknown> = {}): Promise<T> {
  const response = await apiFetch(path, { method: 'POST', body: JSON.stringify(input) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Please authorize this device.');
  return data;
}
