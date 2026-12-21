import { api, safe } from '@/lib/api';
import { Empty, RenderTag } from '@/components/ui';

export const revalidate = 60; // ISR

export default async function Offers() {
  const offers: any[] = await safe(api('/promotions/active', { revalidate: 60 }), []);
  return (
    <div className="stack">
      <h1>Offers for students</h1>
      {offers.length === 0 ? <Empty title="No offers right now" hint="New offers show up here and in your notifications." /> :
        <div className="grid">{offers.map((o) => (
          <div className="ticket hot" key={o._id}><div className="main"><h3>{o.title}</h3><p className="muted small">{o.description}</p><div className="small">Valid until {new Date(o.endsAt).toLocaleDateString()}</div></div>
            <div className="stub"><div className="big-no">{o.type === 'percent' ? `${o.value}%` : `${o.value} EGP`}</div>{o.code && <code>{o.code}</code>}</div></div>))}</div>}
      <RenderTag mode="ISR" why="offers are the same for everyone and change rarely; cached and regenerated every 60 s" />
    </div>
  );
}
