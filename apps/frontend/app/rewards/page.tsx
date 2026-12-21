import Link from 'next/link';
import { api } from '@/lib/api';
import { serverToken, serverUser } from '@/lib/server';
import { Empty, PageHead, RenderTag } from '@/components/ui';

export const dynamic = 'force-dynamic'; // SSR

const TIER_ICON: Record<string, string> = { bronze: '🥉', silver: '🥈', gold: '🥇' };
const TX: Record<string, { icon: string; color: string }> = { earn: { icon: '＋', color: 'var(--go)' }, redeem: { icon: '−', color: 'var(--brand)' }, penalty: { icon: '!', color: 'var(--stop)' } };

export default async function Rewards() {
  const token = serverToken(); const u = serverUser();
  if (!token || u?.role !== 'student') return <Empty icon="🎁" title="Sign in to see your rewards" href="/login" cta="Sign in" />;
  const [acc, txs]: any[] = await Promise.all([
    api('/loyalty/me', { token, noStore: true }).catch(() => null),
    api('/loyalty/transactions', { token, noStore: true }).catch(() => []),
  ]);
  if (!acc) return <Empty title="Rewards are unavailable right now" hint="Try again in a moment." />;
  const from = acc.tier === 'silver' ? 200 : acc.tier === 'gold' ? 500 : 0;
  const pct = acc.next ? Math.min(100, Math.round(((acc.lifetimePoints - from) / (acc.next.at - from)) * 100)) : 100;
  const egp = Math.floor(acc.points / 100) * 10;

  return (
    <>
      <PageHead eyebrow="🎁 Rewards" title={`Hi ${u.name.split(' ')[0]}, your rewards`} sub="Every pickup earns points. 100 points = 10 EGP off at checkout.">
        <Link className="btn" href="/wallet/redeem">Open wallet</Link><Link className="btn ghost" href="/rewards-program">How points work</Link>
      </PageHead>

      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', padding: '1.75rem', background: 'radial-gradient(circle at 95% 0%, rgba(255,201,60,.4), transparent 45%), var(--ink)', color: '#fff' }}>
          <div className="stat"><span style={{ color: '#c9cedb' }}>Points balance</span><b style={{ fontSize: '3rem', color: 'var(--tray)' }}>{acc.points}</b><span style={{ color: '#c9cedb' }}>worth <b style={{ color: '#fff', fontSize: '1rem' }}>{egp} EGP</b> off right now</span></div>
          <div className="stat"><span style={{ color: '#c9cedb' }}>Tier</span><b style={{ textTransform: 'capitalize' }}>{TIER_ICON[acc.tier]} {acc.tier}</b><span style={{ color: '#c9cedb' }}>×{acc.multiplier} points on every order</span></div>
          <div className="stat"><span style={{ color: '#c9cedb' }}>Lifetime points</span><b>{acc.lifetimePoints}</b><span style={{ color: '#c9cedb' }}>since you joined</span></div>
        </div>
        <div style={{ padding: '1.25rem 1.75rem' }}>
          {acc.next ? <>
            <div className="row between small"><b>Progress to {TIER_ICON[acc.next.tier]} <span style={{ textTransform: 'capitalize' }}>{acc.next.tier}</span></b><span className="muted">{acc.lifetimePoints} / {acc.next.at}</span></div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Progress to ${acc.next.tier}`} style={{ height: 12, borderRadius: 999, background: 'var(--bg-2)', marginTop: '.5rem', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, var(--tray), var(--brand))' }} />
            </div>
            <p className="small muted" style={{ margin: '.5rem 0 0' }}>{acc.next.at - acc.lifetimePoints} more points to unlock ×{acc.next.tier === 'silver' ? '1.25' : '1.5'} points.</p>
          </> : <p className="small" style={{ margin: 0 }}>🏆 You reached the top tier. Thank you for eating with us!</p>}
        </div>
      </section>

      <section className="section" style={{ marginTop: '2rem' }}>
        <h2>History</h2>
        {txs.length === 0 ? <p className="muted">No points yet. Complete your first pickup to earn some.</p> :
          <div className="card" style={{ padding: '.25rem 1.25rem' }}>
            {txs.map((t: any) => (
              <div key={t._id} className="row between" style={{ padding: '.8rem 0', borderBottom: '1px solid var(--line)' }}>
                <span className="row" style={{ gap: '.75rem' }}>
                  <span aria-hidden style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 10, background: 'var(--bg-2)', color: TX[t.type]?.color, fontWeight: 900 }}>{TX[t.type]?.icon}</span>
                  <span><b style={{ textTransform: 'capitalize' }}>{t.type}</b><div className="small muted">{t.note || (t.orderId ? `Order ${t.orderId.slice(-6)}` : '')} · {new Date(t.createdAt).toLocaleDateString('en-GB')}</div></span>
                </span>
                <b style={{ color: TX[t.type]?.color }}>{t.points > 0 && t.type === 'earn' ? '+' : ''}{t.points}</b>
              </div>
            ))}
          </div>}
      </section>
      <RenderTag mode="SSR" why="personal balance read with the user's cookie on every request; it must never be served from a shared cache" />
    </>
  );
}
