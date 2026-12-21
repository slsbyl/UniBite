import { RenderTag } from '@/components/ui';

// SSG
export default function Program() {
  const tiers = [['Bronze', '0 points', '1 point per 10 EGP'], ['Silver', '200 lifetime points', '1.25 points per 10 EGP'], ['Gold', '500 lifetime points', '1.5 points per 10 EGP']];
  return (
    <div className="stack">
      <h1>Rewards program</h1>
      <p className="muted">Points are added automatically when the restaurant confirms your pickup. 100 points = 10 EGP off. If you do not pick up within 15 minutes of "Ready", the order expires and 10 points are deducted.</p>
      <div className="grid">{tiers.map(([n, a, b]) => <div className="ticket" key={n}><div className="main"><h3>{n}</h3><div className="small muted">{a}</div></div><div className="stub small">{b}</div></div>)}</div>
      <RenderTag mode="SSG" why="program rules are static content, built once" />
    </div>
  );
}
