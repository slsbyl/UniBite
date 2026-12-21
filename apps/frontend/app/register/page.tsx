'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { saveSession } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';
import AuthShell from '@/components/AuthShell';

export default function Register() {
  const router = useRouter();
  const [f, setF] = useState({ name: '', email: '', password: '', studentId: '' }); const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const { token, user } = await api('/auth/register', { method: 'POST', body: { ...f, studentId: f.studentId || undefined }, token: null });
      saveSession(token, user); router.push('/restaurants');
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const strong = f.password.length >= 8 && /\d/.test(f.password);
  return (
    <>
      <AuthShell title="Create your account" sub="Free for students. Takes less than a minute.">
        <form className="stack" onSubmit={submit}>
          <div><label htmlFor="n">Full name</label><input id="n" autoComplete="name" required value={f.name} onChange={set('name')} /></div>
          <div><label htmlFor="e">University email</label><input id="e" type="email" autoComplete="email" required placeholder="you@university.edu" value={f.email} onChange={set('email')} /></div>
          <div><label htmlFor="s">Student ID <span className="muted">(optional)</span></label><input id="s" inputMode="numeric" value={f.studentId} onChange={set('studentId')} /></div>
          <div>
            <label htmlFor="p">Password</label>
            <input id="p" type="password" autoComplete="new-password" minLength={6} required value={f.password} onChange={set('password')} aria-describedby="p-hint" />
            <div id="p-hint" className="field-hint">{!f.password ? 'At least 6 characters.' : f.password.length < 6 ? `${6 - f.password.length} more characters needed.` : strong ? '✅ Strong password.' : 'OK. Add a number and 8+ characters to make it stronger.'}</div>
          </div>
          {err && <Note kind="err">{err}</Note>}
          <button className="btn lg" style={{ width: '100%' }} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
          <p className="muted small" style={{ textAlign: 'center' }}>Already have an account? <Link href="/login">Sign in</Link></p>
        </form>
      </AuthShell>
      <RenderTag mode="CSR" why="an interactive form; nothing to pre-render" />
    </>
  );
}
