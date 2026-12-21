'use client';
import { useEffect, useState } from 'react';
import { api, money } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';

export default function Admin() {
  const { user } = useRequireRole(['admin']);
  const [sum, setSum] = useState<any>(null); const [restaurants, setRestaurants] = useState<any[]>([]); const [users, setUsers] = useState<any[]>([]);
  const [r, setR] = useState({ name: '', building: '', emoji: '🍽️', capacityPerSlot: 5, avgPrepMinutes: 8 });
  const [u, setU] = useState({ name: '', email: '', password: '', restaurantId: '' });
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const load = () => { api('/orders/stats/summary').then(setSum); api('/restaurants').then(setRestaurants); api('/auth/users').then(setUsers); };
  useEffect(() => { if (user) load(); }, [user]);
  if (!user) return null;
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg({ kind: 'ok', text: ok }); load(); } catch (e: any) { setMsg({ kind: 'err', text: e.message }); } };
  return (
    <div className="stack">
      <h1>Admin</h1>
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}
      {sum && <div className="grid">
        <div className="card"><div className="muted small">Completed orders</div><div className="big-no">{sum.revenue.orders}</div></div>
        <div className="card"><div className="muted small">Revenue</div><div className="big-no">{money(sum.revenue.total)}</div></div>
        {sum.byStatus.map((s: any) => <div className="card" key={s._id}><div className="muted small">{s._id}</div><div className="big-no">{s.count}</div></div>)}</div>}
      <div className="card stack"><h3>Add a restaurant</h3>
        <div className="row"><input style={{ width: 70 }} value={r.emoji} onChange={(e) => setR({ ...r, emoji: e.target.value })} aria-label="Emoji" /><input style={{ flex: 1, minWidth: 160 }} placeholder="Name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /><input style={{ flex: 1, minWidth: 160 }} placeholder="Building" value={r.building} onChange={(e) => setR({ ...r, building: e.target.value })} />
          <button className="btn" disabled={!r.name} onClick={() => run(() => api('/restaurants', { method: 'POST', body: r }), 'Restaurant created. Now create its owner account below.')}>Create</button></div></div>
      <div className="card stack"><h3>Create a restaurant owner account</h3>
        <div className="row"><input placeholder="Name" value={u.name} onChange={(e) => setU({ ...u, name: e.target.value })} /><input placeholder="Email" value={u.email} onChange={(e) => setU({ ...u, email: e.target.value })} /><input type="password" placeholder="Password" value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} />
          <select value={u.restaurantId} onChange={(e) => setU({ ...u, restaurantId: e.target.value })}><option value="">Restaurant…</option>{restaurants.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <button className="btn" disabled={!u.email || !u.restaurantId || u.password.length < 6} onClick={() => run(() => api('/auth/users', { method: 'POST', body: { ...u, role: 'restaurant' } }), 'Owner account created')}>Create</button></div></div>
      <div className="scroll-x"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>{users.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.email}</td><td><span className="badge">{x.role}</span></td></tr>)}</tbody></table></div>
      <RenderTag mode="CSR" why="admin-only tool, no SEO, all data private" />
    </div>
  );
}
