import { api, safe } from '@/lib/api';
import { Empty, RenderTag } from '@/components/ui';

export const revalidate = 300; // ISR

export default async function Rush() {
  const rows: any[] = await safe(api('/slots/stats/rush', { revalidate: 300 }), []);
  return (
    <div className="stack">
      <h1>When is campus busiest?</h1>
      <p className="muted">Share of pickup slots already booked, by time of day, across all restaurants. Pick a green hour and skip the crowd.</p>
      {rows.length === 0 ? <Empty title="No slot data yet" hint="Statistics appear once restaurants publish pickup slots." /> :
        <div className="card stack">{rows.map((r) => (
          <div key={r.time} className="row" style={{ flexWrap: 'nowrap' }}>
            <b style={{ width: 56 }}>{r.time}</b>
            <div style={{ flex: 1, background: '#e4e9f0', borderRadius: 6, height: 18 }}><div style={{ width: `${Math.max(r.occupancy, 2)}%`, height: '100%', borderRadius: 6, background: r.occupancy > 70 ? 'var(--stop)' : r.occupancy > 40 ? 'var(--warn)' : 'var(--go)' }} /></div>
            <span style={{ width: 48, textAlign: 'right' }}>{r.occupancy}%</span>
          </div>))}</div>}
      <RenderTag mode="ISR" why="aggregate statistics that stay valid for minutes; cached and regenerated every 5 minutes" />
    </div>
  );
}
