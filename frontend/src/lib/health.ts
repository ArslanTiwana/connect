export type ConnectionState = 'idle' | 'checking' | 'connected' | 'unavailable' | 'notConfigured';
export async function checkConnection(): Promise<ConnectionState> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (!base) return 'notConfigured';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try {
    const response = await fetch(base + '/api/v1/health', {signal: controller.signal});
    const body: unknown = await response.json();
    return response.ok && typeof body === 'object' && body !== null && 'status' in body && body.status === 'ok'
      ? 'connected' : 'unavailable';
  } catch { return 'unavailable'; } finally { clearTimeout(timer); }
}
