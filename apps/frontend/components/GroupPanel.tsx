'use client';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, money } from '@/lib/api';
import { ORDER_WS } from '@/lib/config';
import { useRouter } from 'next/navigation';
import { Note } from './ui';

/** Group order: a shared cart with a 4-letter code. Members' changes arrive live through the order-service WebSocket. */
export default function GroupPanel({ cart, slotId, user }: { cart: any; slotId: string | null; user: any }) {
  const router = useRouter();
  const [group, setGroup] = useState<any>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!group?.code) return;
    const s = io(`${ORDER_WS}/orders`, { auth: { token: localStorage.getItem('token') } });
    s.on('connect', () => s.emit('join', `group:${group.code}`));
    s.on('group:update', (g: any) => setGroup(g));
    return () => { s.close(); };
  }, [group?.code]);

  const run = async (fn: () => Promise<any>) => { setMsg(''); try { setGroup(await fn()); } catch (e: any) { setMsg(e.message); } };
  const mine = group?.members.find((m: any) => m.userId === user.id);
  const isOwner = group?.ownerId === user.id;

  async function placeOrder() {
    try {
      const o = await api('/orders', { method: 'POST', body: { restaurantId: group.restaurantId, slotId, groupCode: group.code } });
      router.push(`/orders/${o.id}`);
    } catch (e: any) { setMsg(e.message); }
  }

  return (
    <div className="card stack">
      <h2>Order with friends</h2>
      {!group && <>
        <div className="row">
          <button className="btn" disabled={!cart?.restaurantId} onClick={() => run(() => api('/cart/group', { method: 'POST', body: { restaurantId: cart.restaurantId } }))}>Start a group order</button>
          <span className="muted small">uses the restaurant in your cart</span>
        </div>
        <div className="row"><input style={{ maxWidth: 140 }} placeholder="Code, e.g. XK7P" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn ghost" onClick={() => run(() => api(`/cart/group/${code}/join`, { method: 'POST' }))}>Join</button></div>
      </>}
      {group && <>
        <div className="row between"><div>Group code <span className="big-no">{group.code}</span></div><span className="badge">{group.status}</span></div>
        {group.members.map((m: any) => (
          <div key={m.userId} style={{ borderTop: '1px dashed var(--line)', paddingTop: '.4rem' }}>
            <div className="row between"><b>{m.name}{m.userId === group.ownerId ? ' (organizer)' : ''}</b><span>{money(m.subtotal)}</span></div>
            <div className="small muted">{m.items.length ? m.items.map((i: any) => `${i.qty}× ${i.name}`).join(', ') : 'Nothing added yet'}</div>
          </div>
        ))}
        <div className="row between"><b>Group total</b><b>{money(group.total)}</b></div>
        {group.status === 'open' && mine && (
          <button className="btn ghost" disabled={!cart?.items?.length} onClick={() => run(() => api(`/cart/group/${group.code}/items`, { method: 'POST', body: { items: cart.items.map((i: any) => ({ itemId: i.itemId, qty: i.qty })) } }))}>
            Use my cart as my part of the group order
          </button>
        )}
        {isOwner && group.status === 'open' && <button className="btn ghost" onClick={() => run(() => api(`/cart/group/${group.code}/lock`, { method: 'POST' }))}>Lock the group</button>}
        {isOwner && group.status !== 'ordered' && <button className="btn go" disabled={!slotId || group.total === 0} onClick={placeOrder}>{slotId ? 'Place group order' : 'Pick a pickup time above first'}</button>}
        {!isOwner && <p className="small muted">The organizer places the order when everyone is ready.</p>}
      </>}
      {msg && <Note kind="err">{msg}</Note>}
    </div>
  );
}
