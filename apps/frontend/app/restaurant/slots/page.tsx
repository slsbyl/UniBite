'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { todayStr } from '@/lib/config';
import { useRequireRole } from '@/lib/session';
import SlotPicker from '@/components/SlotPicker';
import { Note, RenderTag } from '@/components/ui';

export default function RestaurantSlots() {
  const { user } = useRequireRole(['restaurant']);
  const [f, setF] = useState({ from: '09:00', to: '16:00', stepMinutes: 10, capacity: 5 });
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  if (!user) return null;
  async function generate() {
    try { const r = await api('/slots/generate', { method: 'POST', body: { restaurantId: user!.restaurantId, date: todayStr(), ...f } }); setMsg({ kind: 'ok', text: `${r.created} slots are ready for today` }); }
    catch (e: any) { setMsg({ kind: 'err', text: e.message }); }
  }
  return (
    <div className="stack">
      <h1>Today's pickup slots</h1>
      <div className="card stack">
        <div className="row">
          <div><label>From</label><input type="time" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
          <div><label>To</label><input type="time" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
          <div><label>Every (min)</label><input type="number" min={5} max={60} value={f.stepMinutes} onChange={(e) => setF({ ...f, stepMinutes: +e.target.value })} /></div>
          <div><label>Orders per slot</label><input type="number" min={1} value={f.capacity} onChange={(e) => setF({ ...f, capacity: +e.target.value })} /></div>
        </div>
        <button className="btn" style={{ alignSelf: 'start' }} onClick={generate}>Generate slots</button>
        {msg && <Note kind={msg.kind}>{msg.text}</Note>}
      </div>
      <div className="card"><SlotPicker restaurantId={user.restaurantId!} onSelect={() => {}} /></div>
      <RenderTag mode="CSR" why="restaurant tool; the grid is kept current by long polling" />
    </div>
  );
}
