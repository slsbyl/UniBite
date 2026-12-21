import Link from 'next/link';
import { RenderTag } from '@/components/ui';

// SSG: pure static content, built once at deploy time
const spots = [
  { place: 'Engineering Block', note: 'Ground floor food court and the 2nd floor cafe', walk: 2 },
  { place: 'Main Library', note: 'Quiet coffee corner, best for a quick snack', walk: 4 },
  { place: 'Science Faculty', note: 'Cafeteria next to the central yard', walk: 5 },
  { place: 'Student Center', note: 'Biggest choice, usually the busiest at 12:00', walk: 6 },
];
export default function CampusMap() {
  return (
    <>
      <h1>Campus food map</h1>
      <p className="muted">Walking times are from the nearest lecture-hall entrance. Add them to your timetable settings so pickup suggestions are accurate.</p>
      <div className="grid">
        {spots.map((s) => (
          <div className="ticket" key={s.place}><div className="main"><h3>{s.place}</h3><p className="muted small">{s.note}</p></div><div className="stub"><div className="big-no">{s.walk}</div><div className="small muted">min walk</div></div></div>
        ))}
      </div>
      <p style={{ marginTop: '1rem' }}><Link className="btn" href="/restaurants">See who is open</Link></p>
      <RenderTag mode="SSG" why="static content that never changes between visits, generated at build time" />
    </>
  );
}
