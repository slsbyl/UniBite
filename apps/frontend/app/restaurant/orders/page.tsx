'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, money } from '@/lib/api';
import { ORDER_WS } from '@/lib/config';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';

const COLS = [['Pending', 'Accepted'], ['Accepted', 'Preparing'], ['Preparing', 'Ready'], ['Ready', 'Completed']] as const;

export default function RestaurantOrders() {
  const { user } = useRequireRole(['restaurant']);
  const [orders, setOrders] = useState<any[]>([]);
  const [connected, setConnected] = useState(false);
  const [code, setCode] = useState(''); const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const audio = useRef<AudioContext | null>(null);

  const beep = () => { try { audio.current = audio.current || new AudioContext(); const o = audio.current.createOscillator(); o.connect(audio.current.destination); o.frequency.value = 880; o.start(); o.stop(audio.current.currentTime + 0.15); } catch {} };
  const load = useCallback(() => user?.restaurantId && api(`/orders/restaurant/${user.restaurantId}`).then(setOrders), [user]);

  useEffect(() => {
    if (!user?.restaurantId) return;
    load();
    const s = io(`${ORDER_WS}/orders`, { auth: { token: localStorage.getItem('token') } });
    s.on('connect', () => { setConnected(true); s.emit('join', `restaurant:${user.restaurantId}`); });
    s.on('disconnect', () => setConnected(false));
    s.on('order:new', (o: any) => { setOrders((l) => [...l.filter((x) => x.id !== o.id), o]); beep(); });
    s.on('order:status', (o: any) => setOrders((l) => (['Completed', 'Cancelled', 'NoShow'].includes(o.status) ? l.filter((x) => x.id !== o.id) : [...l.filter((x) => x.id !== o.id), o])));
    return () => { s.close(); };
  }, [user]);
  if (!user) return null;

  const move = (id: string, status: string) => api(`/orders/${id}/status`, { method: 'PATCH', body: { status } }).catch((e) => setMsg({ kind: 'err', text: e.message }));
  async function verify() {
    setMsg(null);
    try { const o = await api('/orders/verify-qr', { method: 'POST', body: { qrToken: code.trim() } }); setMsg({ kind: 'ok', text: `Handed over ${o.orderNumber}` }); setCode(''); }
    catch (e: any) { setMsg({ kind: 'err', text: e.message }); }
  }

  return (
    <div className="stack">
      <div className="row between"><h1>Incoming orders</h1>{connected ? <span className="live">Live</span> : <span className="muted small">Connecting…</span>}</div>
      <div className="card row"><b>Hand over an order</b><input style={{ maxWidth: 320 }} placeholder="Scan QR or type order number" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && verify()} /><button className="btn go" disabled={!code} onClick={verify}>Confirm pickup</button></div>
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}
      <div className="kanban">
        {COLS.map(([status, next]) => {
          const list = orders.filter((o) => o.status === status).sort((a, b) => (a.pickupTime || '').localeCompare(b.pickupTime || ''));
          return (
            <div className="kcol" key={status}>
              <h3>{status} <span className="badge">{list.length}</span></h3>
              <div className="stack">{list.map((o) => (
                <div key={o.id} className="card" style={{ padding: '.6rem' }}>
                  <div className="row between"><b>{o.orderNumber.split('-').slice(0, 2).join('-')}</b><b>⏰ {o.pickupTime}</b></div>
                  <div className="small">{o.userName}</div>
                  <div className="small muted">{o.items.map((i: any) => `${i.qty}× ${i.name}`).join(', ')}</div>
                  <div className="row between" style={{ marginTop: '.4rem' }}><span className="small">{money(o.total)}</span>
                    <span className="row">{status === 'Pending' && <button className="btn danger sm" onClick={() => move(o.id, 'Cancelled')}>Decline</button>}
                      {status !== 'Ready' && <button className="btn sm" onClick={() => move(o.id, next)}>{next}</button>}</span></div>
                </div>))}</div>
            </div>);
        })}
      </div>
      <RenderTag mode="CSR" why="a live operations dashboard; orders arrive over a WebSocket, no pre-rendering needed" />
    </div>
  );
}
