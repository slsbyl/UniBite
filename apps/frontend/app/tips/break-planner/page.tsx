import { RenderTag } from '@/components/ui';

// SSG
export default function BreakPlanner() {
  const rows = [['10 to 15 min', 'Drinks and pre-made snacks. Pick the nearest cafe.'], ['20 to 30 min', 'Sandwiches and wraps. Choose a quiet kitchen.'], ['45 min or more', 'A full meal. Order 15 minutes before the lecture ends.']];
  return (
    <div className="stack">
      <h1>Plan your break</h1>
      <p className="muted">A rule of thumb: pickup time = lecture end + walking time. Never pick a slot that ends after your next lecture starts.</p>
      <div className="scroll-x"><table><thead><tr><th>Your break</th><th>What works</th></tr></thead><tbody>{rows.map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody></table></div>
      <RenderTag mode="SSG" why="evergreen advice, generated once at build time" />
    </div>
  );
}
