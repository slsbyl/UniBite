'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Note } from './ui';

export default function ReviewForm({ order }: { order: any }) {
  const [existing, setExisting] = useState<any>(undefined);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [itemRatings, setItemRatings] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState('');
  useEffect(() => { api(`/reviews/order/${order.id}`).then((r) => setExisting(r || null)).catch(() => setExisting(null)); }, [order.id]);
  if (existing === undefined) return null;
  if (existing) return <Note kind="ok">You rated this order {existing.rating}/5. Thank you!</Note>;
  async function submit() {
    try {
      await api('/reviews', { method: 'POST', body: { orderId: order.id, rating, comment, itemRatings: order.items.filter((i: any) => itemRatings[i.itemId]).map((i: any) => ({ itemId: i.itemId, name: i.name, rating: itemRatings[i.itemId] })) } });
      setExisting({ rating });
    } catch (e: any) { setMsg(e.message); }
  }
  const stars = (v: number, set: (n: number) => void) => [1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="btn ghost sm" style={{ background: n <= v ? 'var(--tray)' : undefined }} onClick={() => set(n)} aria-label={`${n} stars`}>★</button>);
  return (
    <div className="card stack">
      <h3>How was your order?</h3>
      <div className="row">{stars(rating, setRating)}</div>
      {order.items.map((i: any) => <div key={i.itemId} className="row between"><span>{i.name}</span><span className="row">{stars(itemRatings[i.itemId] || 0, (n) => setItemRatings({ ...itemRatings, [i.itemId]: n }))}</span></div>)}
      <textarea rows={2} placeholder="Tell others what you liked (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      {msg && <Note kind="err">{msg}</Note>}
      <button className="btn" onClick={submit}>Send review</button>
    </div>
  );
}
