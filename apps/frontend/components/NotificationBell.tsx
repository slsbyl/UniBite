'use client';
import { useRef, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { api } from '@/lib/api';

/** M5 real-time feature (HTTP short polling): asks the server for news every 5 seconds. */
export default function NotificationBell() {
  const since = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<any[]>([]);
  const [toasts, setToasts] = useState<any[]>([]);

  const { data } = useSWR('notif-poll', async () => {
    const q = since.current ? `?since=${encodeURIComponent(since.current)}` : '';
    const res = await api<any>(`/notifications/unread${q}`);
    const first = since.current === null;
    since.current = res.serverTime;
    if (res.items.length) {
      setRecent((r) => [...res.items, ...r].slice(0, 15));
      if (!first) {
        setToasts((t) => [...t, ...res.items]);
        res.items.forEach((n: any) => setTimeout(() => setToasts((t) => t.filter((x) => x.id !== n.id)), 7000));
      }
    }
    return res;
  }, { refreshInterval: 5000, revalidateOnFocus: true });

  async function readAll() { await api('/notifications/read-all', { method: 'PATCH' }); setRecent([]); }

  return (
    <>
      <div className="bell">
        <button className="icon-btn" aria-label={`Notifications${data?.count ? `, ${data.count} unread` : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden>🔔</span>{data?.count ? <span className="count">{data.count}</span> : null}</button>
        {open && (
          <div className="dropdown">
            <div className="row between"><b>Notifications</b><button className="btn sm ghost" onClick={readAll}>Mark all read</button></div>
            {recent.length === 0 && <p className="muted small">You are all caught up.</p>}
            {recent.map((n) => <div key={n.id} className="stack" style={{ padding: '.45rem 0', borderBottom: '1px solid var(--line)' }}><b>{n.title}</b><div className="small muted">{n.body}</div></div>)}
            <p style={{ margin: '.5rem 0 0' }}><Link href="/notifications" onClick={() => setOpen(false)}>See all</Link></p>
          </div>
        )}
      </div>
      <div className="toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className="toast"><b>{t.title}</b><span className="small">{t.body}</span></div>)}</div>
    </>
  );
}
