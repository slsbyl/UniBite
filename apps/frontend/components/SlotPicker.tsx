'use client';
import { useEffect, useRef, useState } from 'react';
import { API, todayStr } from '@/lib/config';

type Slot = { id: string; startTime: string; endTime: string; available: number; capacity: number };

/**
 * M3 real-time feature (Long Polling).
 * Loop: GET /slots/wait?version=V  -> the server keeps the request open until availability changes (or 25 s pass -> 204).
 */
export default function SlotPicker({ restaurantId, selectedId, onSelect, initial }: {
  restaurantId: string; selectedId?: string | null; onSelect: (s: Slot) => void; initial?: Slot[];
}) {
  const [slots, setSlots] = useState<Slot[]>(initial || []);
  const [live, setLive] = useState(false);
  const [rounds, setRounds] = useState(0);
  const version = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!restaurantId) return;
    let stop = false;
    const ctrl = new AbortController();
    version.current = undefined;
    (async () => {
      while (!stop) {
        try {
          const q = `restaurantId=${restaurantId}&date=${todayStr()}${version.current ? `&version=${version.current}` : ''}`;
          const res = await fetch(`${API}/slots/wait?${q}`, { signal: ctrl.signal });
          if (res.status === 204) { setLive(true); setRounds((r) => r + 1); continue; }      // nothing changed, ask again
          if (!res.ok) throw new Error(`slots ${res.status}`);                               // 4xx/5xx: back off, then retry
          const j = await res.json();
          const d = j.data ?? j;
          setLive(true);
          version.current = d.version;
          setSlots(d.slots || []);
          setRounds((r) => r + 1);
        } catch {
          if (stop) return;
          setLive(false);
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    })();
    return () => { stop = true; ctrl.abort(); };
  }, [restaurantId]);

  return (
    <div>
      <div className="row between"><h3>Pick up time</h3>{live && <span className="live" title={`long-poll rounds: ${rounds}`}>Live availability</span>}</div>
      {slots.length === 0 && <p className="muted small">No pickup slots left today for this restaurant.</p>}
      <div className="slots">
        {slots.map((s) => (
          <button key={s.id} className={`slot ${selectedId === s.id ? 'sel' : ''}`} disabled={s.available <= 0} onClick={() => onSelect(s)}>
            <b>{s.startTime}</b><span>{s.available > 0 ? `${s.available} left` : 'Full'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
