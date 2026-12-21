import Link from 'next/link';
import { api, safe } from '@/lib/api';
import { Empty, RenderTag } from '@/components/ui';

export const revalidate = 120; // ISR

export default async function Popular() {
  const meals: any[] = await safe(api('/orders/stats/popular', { revalidate: 120 }), []);
  return (
    <>
      <h1>Most ordered on campus</h1>
      {meals.length === 0 ? <Empty title="Nothing ranked yet" hint="Meals appear here after the first completed orders." href="/restaurants" cta="Order something" /> :
        <div className="stack">{meals.map((m, i) => (
          <div className="ticket" key={m._id}><div className="main row"><span className="emoji">{m.emoji}</span><div><b>{m.name}</b><div className="small muted"><Link href={`/restaurants/${m.restaurantId}`}>{m.restaurantName}</Link></div></div></div>
            <div className="stub"><div className="big-no">#{i + 1}</div><div className="small muted">{m.sold} sold</div></div></div>))}</div>}
      <RenderTag mode="ISR" why="a ranking that only needs to be fresh every couple of minutes; cached and regenerated every 120 s" />
    </>
  );
}
