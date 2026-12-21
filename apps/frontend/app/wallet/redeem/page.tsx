'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { RenderTag } from '@/components/ui';

export default function Redeem() {
  const { user } = useRequireRole(['student']);
  const [acc, setAcc] = useState<any>(null); const [txs, setTxs] = useState<any[]>([]);
  const [pts, setPts] = useState(100); const [prev, setPrev] = useState<any>(null);
  useEffect(() => { if (user) { api('/loyalty/me').then(setAcc); api('/loyalty/transactions').then(setTxs); } }, [user]);
  useEffect(() => { api(`/loyalty/redeem/preview?points=${pts}`).then(setPrev).catch(() => setPrev(null)); }, [pts]);
  if (!user || !acc) return null;
  const pct = acc.next ? Math.min(100, Math.round((acc.lifetimePoints / acc.next.at) * 100)) : 100;
  return (
    <div className="stack">
      <h1>Points wallet</h1>
      <div className="ticket hot"><div className="main stack">
        <div className="muted">Your balance</div><div className="big-no" style={{ fontSize: '2.4rem' }}>{acc.points} pts</div>
        <div className="small">Tier: <b>{acc.tier.toUpperCase()}</b> · earn ×{acc.multiplier}</div>
        {acc.next && <><div style={{ background: '#e4e9f0', height: 10, borderRadius: 6 }}><div style={{ width: `${pct}%`, height: '100%', background: 'var(--go)', borderRadius: 6 }} /></div><div className="small muted">{acc.next.at - acc.lifetimePoints} more points to {acc.next.tier}</div></>}
      </div></div>
      <div className="card stack">
        <h3>Redeem calculator</h3>
        <div className="row"><input style={{ width: 120 }} type="number" step={100} min={100} value={pts} onChange={(e) => setPts(+e.target.value)} aria-label="Points" />
          {prev ? <b>= {prev.discount} EGP off</b> : <span className="muted small">Use multiples of 100</span>}</div>
        <p className="muted small">Choose how many points to use in your cart before you place an order. <Link href="/cart">Go to cart</Link></p>
      </div>
      <div className="scroll-x"><table><thead><tr><th>When</th><th>What</th><th>Points</th></tr></thead><tbody>
        {txs.map((t) => <tr key={t._id}><td>{new Date(t.createdAt).toLocaleString()}</td><td>{t.note}</td><td style={{ color: t.points < 0 ? 'var(--stop)' : 'var(--go)', fontWeight: 700 }}>{t.points > 0 ? '+' : ''}{t.points}</td></tr>)}
        {txs.length === 0 && <tr><td colSpan={3} className="muted">No activity yet. Pick up an order to earn your first points.</td></tr>}</tbody></table></div>
      <RenderTag mode="CSR" why="a private, interactive calculator that reacts to input" />
    </div>
  );
}
