'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { Empty, RenderTag } from '@/components/ui';

export default function Notifications() {
  const { user } = useRequireRole(['student']);
  const [data, setData] = useState<any>(null); const [page, setPage] = useState(1);
  const load = () => api(`/notifications?page=${page}&limit=15`).then(setData);
  useEffect(() => { if (user) load(); }, [user, page]);
  if (!user || !data) return null;
  return (
    <div className="stack">
      <div className="row between"><h1>Notifications</h1><button className="btn ghost" onClick={() => api('/notifications/read-all', { method: 'PATCH' }).then(load)}>Mark all as read</button></div>
      {data.items.length === 0 ? <Empty title="Nothing yet" hint="Order updates, points and offers will appear here." /> :
        data.items.map((n: any) => (
          <div key={n.id} className="card" style={{ opacity: n.isRead ? .65 : 1, borderLeft: n.isRead ? undefined : '6px solid var(--tray)' }}>
            <div className="row between"><b>{n.title}</b><span className="small muted">{new Date(n.createdAt).toLocaleString()}</span></div>
            <div className="muted">{n.body}</div>
            <div className="row" style={{ marginTop: '.4rem' }}>{n.orderId && <Link className="btn sm ghost" href={`/orders/${n.orderId}`}>Open order</Link>}{!n.isRead && <button className="btn sm ghost" onClick={() => api(`/notifications/${n.id}/read`, { method: 'PATCH' }).then(load)}>Mark read</button>}</div>
          </div>))}
      <div className="row"><button className="btn ghost sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button><button className="btn ghost sm" disabled={page * 15 >= data.total} onClick={() => setPage(page + 1)}>Older</button></div>
      <RenderTag mode="CSR" why="private, per-user list loaded in the browser; new items also arrive through short polling in the bell" />
    </div>
  );
}
