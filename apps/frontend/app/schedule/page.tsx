'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type Lecture = { courseName: string; day: number; start: string; end: string; building?: string };

export default function Schedule() {
  const { user } = useRequireRole(['student']);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [walk, setWalk] = useState(5);
  const [draft, setDraft] = useState<Lecture>({ courseName: '', day: 0, start: '09:00', end: '10:30', building: '' });
  const [nb, setNb] = useState<any>(null); const [msg, setMsg] = useState('');

  const refresh = () => api('/schedule/next-break').then(setNb).catch(() => {});
  useEffect(() => { if (user) { api('/schedule').then((t) => { setLectures(t.lectures || []); setWalk(t.walkMinutes ?? 5); }); refresh(); } }, [user]);
  if (!user) return null;

  async function save(next: Lecture[]) {
    setMsg('');
    try { await api('/schedule', { method: 'PUT', body: { lectures: next.map(({ courseName, day, start, end, building }) => ({ courseName, day, start, end, building: building || undefined })), walkMinutes: walk } }); setLectures(next); setMsg('Saved'); refresh(); }
    catch (e: any) { setMsg(e.message); }
  }

  return (
    <div className="stack">
      <h1>My timetable</h1>
      {nb?.break ? <Note kind="ok">Next break: <b>{nb.break.from} to {nb.break.to}</b> ({nb.break.minutes} min) after {nb.break.afterLecture}. Order now and we will pick a slot that fits.</Note> : nb && <Note>{nb.message}</Note>}
      <div className="card stack">
        <h3>Add a lecture</h3>
        <div className="row">
          <input style={{ flex: 2, minWidth: 160 }} placeholder="Course (e.g. CS425)" value={draft.courseName} onChange={(e) => setDraft({ ...draft, courseName: e.target.value })} />
          <select style={{ width: 140 }} value={draft.day} onChange={(e) => setDraft({ ...draft, day: +e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          <input style={{ width: 110 }} type="time" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} aria-label="Start" />
          <input style={{ width: 110 }} type="time" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} aria-label="End" />
          <button className="btn" disabled={!draft.courseName} onClick={() => { save([...lectures, draft]); setDraft({ ...draft, courseName: '' }); }}>Add</button>
        </div>
        <div className="row"><label htmlFor="w" style={{ margin: 0 }}>Walking time to the restaurant (min)</label><input id="w" style={{ width: 80 }} type="number" min={0} max={30} value={walk} onChange={(e) => setWalk(+e.target.value)} onBlur={() => save(lectures)} /></div>
        {msg && <span className="small muted">{msg}</span>}
      </div>
      <div className="scroll-x"><table><thead><tr><th>Day</th><th>Time</th><th>Course</th><th></th></tr></thead>
        <tbody>{[...lectures].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)).map((l, i) => (
          <tr key={i}><td>{DAYS[l.day]}</td><td>{l.start} – {l.end}</td><td>{l.courseName}</td><td><button className="btn danger sm" onClick={() => save(lectures.filter((x) => x !== l))}>Remove</button></td></tr>))}
          {lectures.length === 0 && <tr><td colSpan={4} className="muted">No lectures yet. Add your first one above.</td></tr>}</tbody></table></div>
      <RenderTag mode="CSR" why="an editor with local form state; the data is private to the student" />
    </div>
  );
}
