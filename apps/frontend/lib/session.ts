'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export type User = { id: string; name: string; email: string; role: 'student' | 'restaurant' | 'admin'; restaurantId?: string };

export function saveSession(token: string, user: User) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  // cookie lets Server Components (SSR pages) know who is asking
  document.cookie = `token=${token}; path=/; max-age=604800; samesite=lax`;
  window.dispatchEvent(new Event('session'));
}
export function clearSession() {
  localStorage.removeItem('token'); localStorage.removeItem('user');
  document.cookie = 'token=; path=/; max-age=0';
  window.dispatchEvent(new Event('session'));
}
function read(): User | null { try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; } }

/** undefined = still loading, null = signed out */
export function useUser(): User | null | undefined {
  const [u, setU] = useState<User | null | undefined>(undefined);
  useEffect(() => { const f = () => setU(read()); f(); window.addEventListener('session', f); return () => window.removeEventListener('session', f); }, []);
  return u;
}
export function useRequireRole(roles: string[]) {
  const user = useUser();
  const router = useRouter();
  useEffect(() => {
    if (user === null) router.replace('/login');
    else if (user && !roles.includes(user.role)) router.replace('/');
  }, [user]);
  return { user: user && roles.includes(user.role) ? user : null, ready: user !== undefined };
}
