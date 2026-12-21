import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { coverOf } from '@/lib/food';
import LiveMenu from '@/components/LiveMenu';
import { RenderTag } from '@/components/ui';

export const dynamic = 'force-dynamic'; // SSR: every request fetches fresh menu + crowd data

export default async function RestaurantPage({ params }: { params: { id: string } }) {
  let restaurant: any, menu: any, summary: any = null, promos: any[] = [];
  try {
    [restaurant, menu] = await Promise.all([api(`/restaurants/${params.id}`, { noStore: true }), api(`/menu/restaurant/${params.id}`, { noStore: true })]);
  } catch { notFound(); }
  [summary, promos] = await Promise.all([
    api(`/reviews/restaurant/${params.id}/summary`, { noStore: true }).catch(() => null),
    api<any[]>('/promotions/active', { noStore: true }).catch(() => []),
  ]);
  return (
    <>
      <div className="rp-cover" style={{ background: coverOf(restaurant.id || restaurant._id) }} aria-hidden>
        <span className="rp-art">{restaurant.emoji}</span>
      </div>
      <section className="rp-info card">
        <nav className="small muted" aria-label="Breadcrumb"><Link href="/restaurants">← All restaurants</Link></nav>
        <div className="rp-head">
          <span className="rp-logo" aria-hidden>{restaurant.emoji}</span>
          <div style={{ minWidth: 0 }}>
            <h1>{restaurant.name}</h1>
            <p className="muted" style={{ margin: 0 }}>{restaurant.description}</p>
          </div>
          <span className={`badge ${restaurant.isOpen ? 'low' : 'high'}`} style={{ marginLeft: 'auto' }}>{restaurant.isOpen ? 'Open now' : 'Closed'}</span>
        </div>
        <dl className="rp-facts">
          <Link href={`/restaurants/${params.id}/reviews`}><dt>Rating</dt><dd>{summary?.count ? <>★ {summary.average} <small>({summary.count})</small></> : 'New'}</dd></Link>
          <div><dt>Pickup at</dt><dd>📍 {restaurant.building}</dd></div>
          <div><dt>Ready in</dt><dd>⏱ ~{restaurant.etaMinutes} min</dd></div>
          <Link href={`/pickup/${params.id}`}><dt>Pickup times</dt><dd>⏰ See slots</dd></Link>
        </dl>
        {promos.length > 0 && (
          <div className="rp-offers">
            {promos.map((p) => <span key={p._id} className="rp-offer">🏷️ <b>{p.type === 'percent' ? `${p.value}% off` : `${p.value} EGP off`}</b> with code <code>{p.code}</code><span className="muted"> · {p.description}</span></span>)}
          </div>
        )}
      </section>
      {!restaurant.isOpen && <div className="note err" style={{ margin: '1rem 0' }}><div>This restaurant is closed right now. You can still browse the menu.</div></div>}
      <LiveMenu restaurant={restaurant} initialMenu={menu} />
      <RenderTag mode="SSR" why="menu, stock and crowd must be current on first paint; SSE then keeps them live" />
    </>
  );
}
