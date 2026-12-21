import { cookies } from 'next/headers';

export function serverToken(): string | null { return cookies().get('token')?.value ?? null; }
/** Decodes (does NOT verify) the JWT payload just to show the name; the API verifies the signature on every call. */
export function serverUser(): { id: string; name: string; role: string; restaurantId?: string } | null {
  const t = serverToken();
  if (!t) return null;
  try {
    const p = JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());
    return { id: p.sub, name: p.name, role: p.role, restaurantId: p.restaurantId };
  } catch { return null; }
}
