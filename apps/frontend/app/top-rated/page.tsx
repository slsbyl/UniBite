import Link from 'next/link';
import { api, safe } from '@/lib/api';
import { Empty, RenderTag } from '@/components/ui';

export const revalidate = 120; // ISR

export default async function TopRated() {
  const [top, restaurants]: any[] = await Promise.all([safe(api('/reviews/top-rated', { revalidate: 120 }), []), safe(api('/restaurants', { revalidate: 120 }), [])]);
  const byId = Object.fromEntries(restaurants.map((r: any) => [r.id, r]));
  const rows = top.filter((t: any) => byId[t.restaurantId]);
  return (
    <div className="stack">
      <h1>Top rated on campus</h1>
      {rows.length === 0 ? <Empty title="No ratings yet" hint="Rate your next pickup to start the ranking." href="/restaurants" cta="Browse restaurants" /> :
        rows.map((t: any, i: number) => (
          <Link key={t.restaurantId} href={`/restaurants/${t.restaurantId}/reviews`} style={{ textDecoration: 'none' }}>
            <div className="ticket"><div className="main row"><span className="emoji">{byId[t.restaurantId].emoji}</span><b>{byId[t.restaurantId].name}</b></div><div className="stub"><div className="big-no">★ {t.average}</div><div className="small muted">{t.count} reviews · #{i + 1}</div></div></div>
          </Link>))}
      <RenderTag mode="ISR" why="rankings tolerate a couple of minutes of delay; cached and regenerated every 120 s" />
    </div>
  );
}
