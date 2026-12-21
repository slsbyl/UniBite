import Link from 'next/link';
import { api, money } from '@/lib/api';
import { serverToken, serverUser } from '@/lib/server';
import { Empty, PageHead, RenderTag, StatusBadge } from '@/components/ui';
import ReorderButton from '@/components/ReorderButton';

export const dynamic = 'force-dynamic'; // SSR: personal data, must never be cached

const ACTIVE = ['Pending', 'Accepted', 'Preparing', 'Ready'];

function OrderTicket({ o }: { o: any }) {
  return (
    <Link href={`/orders/${o.id}`} style={{ textDecoration: 'none' }}>
      <div className={`ticket ${o.status === 'Ready' ? 'hot' : ''}`}>
        <div className="main">
          <div className="row between"><b>{o.restaurantName}</b><StatusBadge status={o.status} /></div>
          <div className="small muted" style={{ marginTop: '.3rem' }}>{o.items.map((i: any) => `${i.emoji || ''} ${i.qty}× ${i.name}`).join(' · ')}</div>
          <div className="small" style={{ marginTop: '.3rem' }}>📅 {o.pickupDate} · ⏰ pickup <b>{o.pickupTime}</b></div>
        </div>
        <div className="stub"><div className="big-no">{o.orderNumber.split('-').slice(0, 2).join('-')}</div><div className="small muted">{money(o.total)}</div></div>
      </div>
    </Link>
  );
}

export default async function Orders() {
  const token = serverToken(); const user = serverUser();
  if (!token || user?.role !== 'student') return <Empty icon="🔐" title="Sign in to see your orders" href="/login" cta="Sign in" />;
  const orders: any[] = await api('/orders/my', { token, noStore: true }).catch(() => []);
  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const past = orders.filter((o) => !ACTIVE.includes(o.status));
  return (
    <>
      <PageHead eyebrow="🧾 Your food" title="My orders" sub={`${active.length} active · ${past.length} past`}>
        <Link className="btn" href="/restaurants">+ New order</Link>
      </PageHead>
      {orders.length === 0 ? <Empty icon="🥡" title="No orders yet" hint="Your first pickup is one tap away." href="/restaurants" cta="Browse restaurants" /> : <>
        {active.length > 0 && <section className="stack" style={{ marginBottom: '2rem' }}><h2>On the way</h2>{active.map((o) => <OrderTicket key={o.id} o={o} />)}</section>}
        {past.length > 0 && <section className="stack"><h2>Past orders</h2>
          {past.map((o) => (
            <div key={o.id} className="stack" style={{ gap: 0 }}>
              <OrderTicket o={o} />
              {o.status === 'Completed' && <div className="row" style={{ justifyContent: 'flex-end', marginTop: '.5rem' }}><ReorderButton orderId={o.id} className="btn ghost sm" /></div>}
            </div>
          ))}
        </section>}
      </>}
      <RenderTag mode="SSR" why="the list belongs to the signed-in user (read from the cookie) and changes often, so it is rendered per request" />
    </>
  );
}
