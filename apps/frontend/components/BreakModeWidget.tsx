'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { CrowdMeter, Skeleton } from './ui';

/** "Break Mode": tell us how many minutes you have, we show what can be ready in time. */
export default function BreakModeWidget() {
  const [minutes, setMinutes] = useState(30);
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/restaurants/break-mode?minutes=${minutes}`).then(setList).catch(() => setList([])), 250);
    return () => clearTimeout(t);
  }, [minutes]);
  return (
    <div className="ticket hot" style={{ gridTemplateColumns: '1fr' }}>
      <div className="main stack" style={{ padding: '1.5rem' }}>
        <div className="row between">
          <span className="eyebrow" style={{ margin: 0 }}>⏱ Break mode</span>
          <span className="tag">live estimate</span>
        </div>
        <h2 style={{ margin: 0 }}>I have <span style={{ color: 'var(--brand)' }}>{minutes}</span> minutes</h2>
        <input type="range" min={10} max={90} step={5} value={minutes} onChange={(e) => setMinutes(+e.target.value)} aria-label="Minutes until your next lecture" />
        <div className="row between small muted" style={{ marginTop: 0 }}><span>10 min</span><span>90 min</span></div>
        {list === null && <div className="stack"><Skeleton h={44} /><Skeleton h={44} /></div>}
        {list && list.length === 0 && <p className="muted">Nothing can be ready in time. Slide for more minutes.</p>}
        <div className="bm-list">
          {list?.map((r) => (
            <Link key={r.id} href={`/restaurants/${r.id}`} style={{ textDecoration: 'none', display: 'block' }}>
              <div className="row between" style={{ padding: '.7rem .25rem', borderTop: '1px dashed var(--line-2)', minHeight: 48 }}>
                <span className="row" style={{ gap: '.6rem' }}><span className="emoji" style={{ fontSize: '1.4rem' }} aria-hidden>{r.emoji}</span><b>{r.name}</b></span>
                <span className="row" style={{ gap: '.6rem' }}><CrowdMeter level={r.crowdLevel} /><b>{r.etaMinutes} min</b></span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
