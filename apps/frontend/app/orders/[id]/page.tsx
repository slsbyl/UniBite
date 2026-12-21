'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import { api, money } from '@/lib/api';
import { ORDER_WS } from '@/lib/config';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag, Skeleton, StatusBadge } from '@/components/ui';
import ReviewForm from '@/components/ReviewForm';
import ReorderButton from '@/components/ReorderButton';

const FLOW = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Completed'];
const STAGE: Record<string, { icon: string; title: string; text: string }> = {
  Pending: { icon: '📨', title: 'Order sent', text: 'Waiting for the kitchen to accept it…' },
  Accepted: { icon: '👍', title: 'Accepted', text: 'The kitchen has your order and will start soon.' },
  Preparing: { icon: '👨‍🍳', title: 'On the stove', text: 'Your food is being prepared right now.' },
  Ready: { icon: '🎉', title: 'Ready for pickup!', text: 'Head to the counter and show the QR code below.' },
  Completed: { icon: '✅', title: 'Picked up', text: 'Enjoy your meal. Points have been added to your wallet.' },
  Cancelled: { icon: '🚫', title: 'Cancelled', text: 'This order was cancelled. Your slot and stock were released.' },
  NoShow: { icon: '⌛', title: 'Not picked up', text: 'The pickup window passed before the order was collected.' },
};

/** Minutes until the pickup time (campus time), refreshed every 20 s. */
function useCountdown(date?: string, time?: string) {
  const [mins, setMins] = useState<number | null>(null);
  useEffect(() => {
    if (!date || !time) return;
    const calc = () => setMins(Math.round((new Date(`${date}T${time}:00+02:00`).getTime() - Date.now()) / 60000));
    calc(); const t = setInterval(calc, 20000); return () => clearInterval(t);
  }, [date, time]);
  return mins;
}

export default function OrderTracking({ params }: { params: { id: string } }) {
  const { user } = useRequireRole(['student']);
  const [order, setOrder] = useState<any>(null);
  const [connected, setConnected] = useState(false);
  const [err, setErr] = useState('');
  const mins = useCountdown(order?.pickupDate, order?.pickupTime);

  useEffect(() => {
    if (!user) return;
    api(`/orders/${params.id}`).then(setOrder).catch((e) => setErr(e.message));
    // M2 real-time feature: WebSocket room "order:<id>"
    const s = io(`${ORDER_WS}/orders`, { auth: { token: localStorage.getItem('token') } });
    s.on('connect', () => { setConnected(true); s.emit('join', `order:${params.id}`); });
    s.on('disconnect', () => setConnected(false));
    s.on('order:status', (o: any) => setOrder(o));
    return () => { s.close(); };
  }, [user, params.id]);

  if (err) return <Note kind="err">{err}</Note>;
  if (!order) return <div className="stack"><Skeleton h={44} w="45%" /><Skeleton h={200} r={16} /><Skeleton h={180} r={16} /></div>;
  const idx = FLOW.indexOf(order.status);
  const ended = ['Cancelled', 'NoShow'].includes(order.status);
  const stage = STAGE[order.status] || STAGE.Pending;
  const active = !ended && order.status !== 'Completed';

  return (
    <div className="stack">
      <nav className="small muted" aria-label="Breadcrumb"><Link href="/orders">My orders</Link> / <span aria-current="page">{order.orderNumber}</span></nav>
      <div className="row between"><h1 style={{ margin: 0 }}>Order {order.orderNumber.split('-').slice(0, 2).join('-')}</h1>{connected ? <span className="live">Live</span> : <span className="small muted">Connecting…</span>}</div>

      <section className="card" aria-live="polite" style={order.status === 'Ready' ? { borderColor: 'var(--go)', boxShadow: '0 0 0 4px var(--go-soft)' } : undefined}>
        <div className="row between">
          <div className="row" style={{ gap: '1rem' }}>
            <span className="dish" aria-hidden style={{ fontSize: '2.2rem' }}>{stage.icon}</span>
            <div><h2 style={{ margin: 0 }}>{stage.title}</h2><p className="muted" style={{ margin: 0 }}>{stage.text}</p></div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <StatusBadge status={order.status} />
            <div className="small muted" style={{ marginTop: '.35rem' }}>{order.restaurantName}</div>
          </div>
        </div>
        {!ended && <div className="steps" aria-label={`Order progress: step ${idx + 1} of ${FLOW.length}`}>{FLOW.map((s, i) => <div key={s} className={`step ${i < idx ? 'done' : ''} ${i === idx ? 'done now' : ''}`}>{s}</div>)}</div>}
        {active && mins !== null && (
          <div className="row between" style={{ borderTop: '1px dashed var(--line-2)', paddingTop: '1rem', marginTop: '1rem' }}>
            <div><div className="small muted">Pickup at {order.pickupTime}</div>
              <div className="countdown">{mins > 0 ? (mins >= 60 ? <>{Math.floor(mins / 60)}<small>h</small>{String(mins % 60).padStart(2, '0')}<small>min to go</small></> : <>{mins}<small>min to go</small></>) : <>Now<small>pickup window open</small></>}</div></div>
            {order.etaMinutes ? <div className="stat" style={{ textAlign: 'right' }}><span>Kitchen estimate</span><b style={{ fontSize: '1.4rem' }}>~{order.etaMinutes} min</b></div> : null}
          </div>
        )}
      </section>

      <div className="ticket hot">
        <div className="main stack">
          <h3 style={{ margin: 0 }}>🧾 Your tray</h3>
          {order.items.map((i: any) => <div key={i.itemId} className="row between"><span>{i.emoji} {i.qty}× {i.name}</span><span>{money(i.price * i.qty)}</span></div>)}
          {order.discount + order.pointsDiscount > 0 && <div className="row between" style={{ color: 'var(--go)' }}><span>Discounts{order.promoCode ? ` (${order.promoCode})` : ''}</span><span>−{money(order.discount + order.pointsDiscount)}</span></div>}
          <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: '.75rem' }}><b>Total · pay at pickup</b><b className="price" style={{ fontSize: '1.3rem' }}>{money(order.total)}</b></div>
          <div className="small muted">📅 {order.pickupDate} · ⏰ <b>{order.pickupTime}</b></div>
          <div className="row">
            {order.status === 'Pending' && <button className="btn danger sm" onClick={() => api(`/orders/${order.id}/cancel`, { method: 'POST' }).then(setOrder).catch((e) => setErr(e.message))}>Cancel order</button>}
            {['Completed', 'Cancelled', 'NoShow'].includes(order.status) && <ReorderButton orderId={order.id} onError={setErr} />}
          </div>
        </div>
        {!ended && <div className="stub" style={{ minWidth: 170 }}>
          <div style={{ background: '#fff', padding: '.5rem', borderRadius: 12 }}><QRCodeSVG value={order.qrToken} size={128} /></div>
          <div><div className="small muted" style={{ marginTop: '.5rem' }}>Show at the counter</div><b className="big-no" style={{ fontSize: '1.15rem' }}>{order.orderNumber}</b></div>
        </div>}
      </div>
      {order.status === 'Completed' && <ReviewForm order={order} />}
      <RenderTag mode="CSR" why="a live page: the WebSocket pushes every status change into the browser, so nothing is pre-rendered" />
    </div>
  );
}
