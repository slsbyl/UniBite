'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, money } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';

export default function MenuManager() {
  const { user } = useRequireRole(['restaurant']);
  const [menu, setMenu] = useState<any>({ categories: [], items: [] });
  const [restaurant, setRestaurant] = useState<any>(null);
  const [form, setForm] = useState({ name: '', price: '', emoji: '🍴', stock: '30', categoryId: '', prepMinutes: '5' });
  const [catName, setCatName] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    if (!user?.restaurantId) return;
    setMenu(await api(`/menu/restaurant/${user.restaurantId}`));
    setRestaurant(await api(`/restaurants/${user.restaurantId}`));
  }, [user]);
  useEffect(() => { load(); }, [load]);
  if (!user) return null;
  const run = async (fn: () => Promise<any>) => { setMsg(''); try { await fn(); await load(); } catch (e: any) { setMsg(e.message); } };

  return (
    <div className="stack">
      <div className="row between">
        <h1>Menu manager {restaurant && `· ${restaurant.name}`}</h1>
        {restaurant && <button className={`btn ${restaurant.isOpen ? 'danger' : 'go'}`} onClick={() => run(() => api(`/restaurants/${user.restaurantId}/open`, { method: 'PATCH', body: { isOpen: !restaurant.isOpen } }))}>{restaurant.isOpen ? 'Close restaurant' : 'Open restaurant'}</button>}
      </div>
      {msg && <Note kind="err">{msg}</Note>}
      <div className="card">
        <h3>Add a dish</h3>
        <div className="row">
          <input style={{ width: 70 }} value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} aria-label="Emoji" />
          <input style={{ flex: 2, minWidth: 160 }} placeholder="Dish name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input style={{ width: 90 }} type="number" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          <input style={{ width: 90 }} type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          <select style={{ width: 160 }} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}><option value="">No category</option>{menu.categories.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
          <button className="btn" disabled={!form.name || !form.price} onClick={() => run(() => api('/menu/items', { method: 'POST', body: { restaurantId: user.restaurantId, name: form.name, price: +form.price, emoji: form.emoji, stock: +form.stock, prepMinutes: +form.prepMinutes, categoryId: form.categoryId || undefined } }).then(() => setForm({ ...form, name: '', price: '' })))}>Add dish</button>
        </div>
        <div className="row" style={{ marginTop: '.6rem' }}>
          <input style={{ maxWidth: 220 }} placeholder="New category (e.g. Drinks)" value={catName} onChange={(e) => setCatName(e.target.value)} />
          <button className="btn ghost" disabled={!catName} onClick={() => run(() => api('/menu/categories', { method: 'POST', body: { restaurantId: user.restaurantId, name: catName } }).then(() => setCatName('')))}>Add category</button>
        </div>
      </div>
      <div className="scroll-x"><table>
        <thead><tr><th></th><th>Dish</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead>
        <tbody>{menu.items.map((i: any) => (
          <tr key={i._id}>
            <td className="emoji">{i.emoji}</td><td><b>{i.name}</b></td>
            <td><input style={{ width: 80 }} type="number" defaultValue={i.price} onBlur={(e) => +e.target.value !== i.price && run(() => api(`/menu/items/${i._id}`, { method: 'PATCH', body: { price: +e.target.value } }))} /></td>
            <td><input style={{ width: 80 }} type="number" min={0} defaultValue={i.stock} onBlur={(e) => +e.target.value !== i.stock && run(() => api(`/menu/items/${i._id}/stock`, { method: 'PATCH', body: { stock: +e.target.value } }))} /></td>
            <td>{i.isAvailable ? <span className="badge low">Available</span> : <span className="badge high">Sold out</span>} <span className="small muted">{money(i.price)}</span></td>
            <td><button className="btn danger sm" onClick={() => confirm(`Delete ${i.name}?`) && run(() => api(`/menu/items/${i._id}`, { method: 'DELETE' }))}>Delete</button></td>
          </tr>))}</tbody>
      </table></div>
      <p className="muted small">Set the stock to 0 and the dish disappears from every student's screen immediately (Server-Sent Events).</p>
      <RenderTag mode="CSR" why="a private, highly interactive dashboard; nothing here needs SEO or pre-rendering" />
    </div>
  );
}
