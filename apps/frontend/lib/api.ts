import { API } from './config';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
type Opts = { method?: string; body?: any; token?: string | null; revalidate?: number; noStore?: boolean };

/** One fetch helper for client and server components. Unwraps { success, data } from the NestJS interceptor. */
export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const token = opts.token !== undefined ? opts.token : typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const init: any = { method: opts.method || 'GET', headers };
  if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
  if (opts.noStore) init.cache = 'no-store';
  else if (opts.revalidate !== undefined) init.next = { revalidate: opts.revalidate };
  const res = await fetch(API + path, init);
  if (res.status === 204) return null as T;
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    const m = json?.message;
    throw new ApiError(Array.isArray(m) ? m.join(', ') : m || res.statusText, res.status);
  }
  return (json && json.success === true ? json.data : json) as T;
}

/** For static / ISR pages: the build must not fail when the API is asleep. */
export async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try { return await p; } catch { return fallback; }
}
export const money = (n: number) => `${(Math.round((n || 0) * 100) / 100).toString()} EGP`;
