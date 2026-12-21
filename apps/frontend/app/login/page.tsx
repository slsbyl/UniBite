'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { saveSession } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';
import AuthShell from '@/components/AuthShell';

// Seeded demo accounts (scripts/seed.js): shown on the login page for quick testing
const DEMO = [
  { label: '🎓 Student', email: 'student@unibite.edu', password: 'Student@123' },
  { label: '👨‍🍳 Restaurant', email: 'campus.grill@unibite.edu', password: 'Rest@123' },
  { label: '🛠 Admin', email: 'admin@unibite.edu', password: 'Admin@123' },
];

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [err, setErr] = useState('');
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { email, password }, token: null });
      saveSession(token, user);
      router.push(user.role === 'restaurant' ? '/restaurant/orders' : user.role === 'admin' ? '/admin' : '/restaurants');
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }
  return (
    <>
      <AuthShell title="Welcome back" sub="Sign in to order, track and collect your food.">
        <form className="stack" onSubmit={submit} noValidate={false}>
          <div><label htmlFor="e">Email</label><input id="e" type="email" autoComplete="email" required placeholder="you@university.edu" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div>
            <label htmlFor="p">Password</label>
            <div style={{ position: 'relative' }}>
              <input id="p" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: '4.5rem' }} />
              <button type="button" className="btn ghost sm" onClick={() => setShow(!show)} aria-pressed={show} style={{ position: 'absolute', right: 5, top: 5, minHeight: 36, border: 0 }}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          {err && <Note kind="err">{err}</Note>}
          <button className="btn lg" style={{ width: '100%' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="muted small" style={{ textAlign: 'center' }}>New here? <Link href="/register">Create a student account</Link></p>
          <div style={{ borderTop: '1px dashed var(--line-2)', paddingTop: '1rem' }}>
            <div className="small muted" style={{ marginBottom: '.5rem' }}>Demo accounts (fill the form)</div>
            <div className="row" style={{ gap: '.5rem' }}>{DEMO.map((d) => <button type="button" key={d.email} className="chip" onClick={() => { setEmail(d.email); setPassword(d.password); }}>{d.label}</button>)}</div>
          </div>
        </form>
      </AuthShell>
      <RenderTag mode="CSR" why="form state and redirect after login happen in the browser" />
    </>
  );
}
