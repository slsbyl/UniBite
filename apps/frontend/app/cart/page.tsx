'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, money } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import SlotPicker from '@/components/SlotPicker';
import GroupPanel from '@/components/GroupPanel';
import { Empty, Note, RenderTag } from '@/components/ui';

export default function CartPage() {
  const { user } = useRequireRole(['student']);
  const router = useRouter();
  const [cart, setCart] = useState<any>(null);
  const [slot, setSlot] = useState<any>(null);
  const [promo, setPromo] = useState(''); const [promoRes, setPromoRes] = useState<any>(null);
  const [points, setPoints] = useState(0); const [balance, setBalance] = useState(0);
  const [eta, setEta] = useState<any>(null);
  const [suggest, setSuggest] = useState<any>(null);
  const [msg, setMsg] = useState<{ kind: 'err' | 'ok'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const c = await api('/cart'); setCart(c);
    if (c.restaurantId) api(`/orders/eta?restaurantId=${c.restaurantId}&items=${c.items.length}`).then(setEta).catch(() => {});
  }, []);
  useEffect(() => { if (user) { load(); api('/loyalty/me').then((a) => setBalance(a.points)).catch(() => {}); } }, [user, load]);
  if (!user || !cart) return null;

  const change = async (itemId: string, qty: number) => setCart(await api(`/cart/items/${itemId}`, { method: 'PATCH', body: { qty } }));
  async function applyPromo() {
    setMsg(null);
    try { setPromoRes(await api('/promotions/apply', { method: 'POST', body: { code: promo, subtotal: cart.total, restaurantId: cart.restaurantId } })); }
    catch (e: any) { setPromoRes(null); setMsg({ kind: 'err', text: e.message }); }
  }
  async function suggestSlot() {
    setMsg(null);
    try {
      const s = await api(`/schedule/suggest-slot?restaurantId=${cart.restaurantId}`); setSuggest(s);
      if (s.suggested) setSlot(s.suggested); else setMsg({ kind: 'err', text: s.message || 'No free slot fits your break. Pick one manually.' });
    } catch (e: any) { setMsg({ kind: 'err', text: e.message }); }
  }
  async function placeOrder() {
    setBusy(true); setMsg(null);
    try {
      const o = await api('/orders', { method: 'POST', body: { restaurantId: cart.restaurantId, slotId: slot.id || slot._id, items: cart.items.map((i: any) => ({ itemId: i.itemId, qty: i.qty })), promoCode: promoRes ? promo : undefined, redeemPoints: points || undefined } });
      router.push(`/orders/${o.id}`);
    } catch (e: any) { setMsg({ kind: 'err', text: e.message }); setBusy(false); }
  }
  const discount = (promoRes?.discount || 0) + points / 10;
  const total = Math.max(0, cart.total - discount);

  if (!cart.items.length) return <><h1>Your cart</h1><Empty title="Your cart is empty" hint="Pick a restaurant and add what you want to eat." href="/restaurants" cta="Browse restaurants" /><div style={{ marginTop: '1rem' }}><GroupPanel cart={cart} slotId={null} user={user} /></div></>;

  return (
    <div className="stack">
      <h1>Your cart</h1>
      <div className="card">
        {cart.items.map((i: any) => (
          <div key={i.itemId} className="item">
            <span className="emoji">{i.emoji}</span><div><b>{i.name}</b><div className="small muted">{money(i.price)} each</div></div>
            <div className="row"><button className="btn ghost sm" onClick={() => change(i.itemId, i.qty - 1)}>−</button><b>{i.qty}</b><button className="btn ghost sm" onClick={() => change(i.itemId, Math.min(i.qty + 1, 20))}>+</button></div>
          </div>))}
        <div className="row between" style={{ marginTop: '.6rem' }}><span>Subtotal</span><b>{money(cart.total)}</b></div>
        {eta && <p className="small muted" style={{ margin: '.4rem 0 0' }}>Kitchen estimate: about {eta.etaMinutes} min · crowd: {eta.crowdLevel}</p>}
      </div>

      <div className="card stack">
        <SlotPicker restaurantId={cart.restaurantId} selectedId={slot?.id || slot?._id} onSelect={setSlot} />
        <div className="row"><button className="btn ghost" onClick={suggestSlot}>Suggest a time from my timetable</button><Link className="small" href="/schedule">Edit timetable</Link></div>
        {suggest?.break && <Note kind="ok">Your break: {suggest.break.from} to {suggest.break.to} ({suggest.break.minutes} min) after {suggest.break.afterLecture}.</Note>}
        {slot && <Note kind="ok">Pickup at <b>{slot.startTime}</b></Note>}
      </div>

      <div className="card stack">
        <h3>Discounts</h3>
        <div className="row"><input style={{ maxWidth: 200 }} placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} /><button className="btn ghost" onClick={applyPromo} disabled={!promo}>Apply</button>{promoRes && <span className="badge low">−{money(promoRes.discount)} {promoRes.title}</span>}</div>
        <div className="row"><label htmlFor="pts" style={{ margin: 0 }}>Use points (you have {balance})</label>
          <select id="pts" style={{ width: 140 }} value={points} onChange={(e) => setPoints(+e.target.value)}><option value={0}>None</option>{Array.from({ length: Math.floor(balance / 100) }, (_, k) => (k + 1) * 100).map((p) => <option key={p} value={p}>{p} pts = −{p / 10} EGP</option>)}</select></div>
      </div>

      {msg && <Note kind={msg.kind}>{msg.text}</Note>}
      <div className="row between card">
        <div><div className="muted small">Total (pay at pickup)</div><div className="big-no">{money(total)}</div></div>
        <button className="btn go" disabled={!slot || busy} onClick={placeOrder}>{slot ? 'Place order' : 'Choose a pickup time'}</button>
      </div>
      <GroupPanel cart={cart} slotId={slot?.id || slot?._id || null} user={user} />
      <RenderTag mode="CSR" why="cart, discounts and slot picking are private and interactive; data is fetched in the browser with the user's token" />
    </div>
  );
}
