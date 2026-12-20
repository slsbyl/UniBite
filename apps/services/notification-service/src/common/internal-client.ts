import axios, { Method } from 'axios';

/** Calls another microservice with the shared internal key; unwraps { success, data }. */
export async function internal<T = any>(method: Method, url: string, data?: any, params?: any): Promise<T> {
  const res = await axios.request({
    method,
    url,
    data,
    params,
    timeout: 8000,
    headers: { 'x-internal-key': process.env.INTERNAL_KEY || 'dev-internal-key' },
  });
  return res.data && res.data.success === true ? res.data.data : res.data;
}

/** Best-effort call: never throws (used for notifications and other non-critical side effects). */
export async function internalSafe(method: Method, url: string, data?: any, params?: any) {
  try {
    return await internal(method, url, data, params);
  } catch (e: any) {
    console.warn(`[internal] ${method} ${url} failed: ${downstreamMessage(e)}`);
    return null;
  }
}

export function downstreamMessage(e: any): string {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(', ') : m || e?.message || 'Downstream service error';
}
