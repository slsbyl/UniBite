'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/session';
import { Note, RenderTag } from '@/components/ui';

export default function AdminPromotions() {
  const { user } = useRequireRole(['admin']);
  const [promos, setPromos] = useState<any[]>([]); const [subs, setSubs] = useState<any[]>([]); const [deliv, setDeliv] = useState<any[]>([]); const [logs, setLogs] = useState<any[]>([]);
  const [p, setP] = useState({ title: '', code: '', type: 'percent', value: 10, days: 7 });
  const [url, setUrl] = useState(''); const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const load = () => { api('/promotions').then(setPromos); api('/promotions/webhooks/subscriptions').then(setSubs); api('/promotions/webhooks/deliveries').then(setDeliv); api('/loyalty/admin/webhook-logs').then(setLogs); };
  useEffect(() => { if (user) { load(); const t = setInterval(load, 8000); return () => clearInterval(t); } }, [user]);
  if (!user) return null;
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg({ kind: 'ok', text: ok }); load(); } catch (e: any) { setMsg({ kind: 'err', text: e.message }); } };
  const create = () => run(() => api('/promotions', { method: 'POST', body: { title: p.title, code: p.code || undefined, type: p.type, value: +p.value, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + p.days * 86400000).toISOString() } }), 'Offer published. Subscribers were notified by webhook.');
  return (
    <div className="stack">
      <h1>Promotions and webhooks</h1>
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}
      <div className="card stack"><h3>Publish an offer</h3>
        <div className="row"><input style={{ flex: 2, minWidth: 180 }} placeholder="Title (e.g. Exam week -15%)" value={p.title} onChange={(e) => setP({ ...p, title: e.target.value })} /><input style={{ width: 130 }} placeholder="Code" value={p.code} onChange={(e) => setP({ ...p, code: e.target.value.toUpperCase() })} />
          <select style={{ width: 130 }} value={p.type} onChange={(e) => setP({ ...p, type: e.target.value })}><option value="percent">Percent</option><option value="fixed">Fixed EGP</option></select>
          <input style={{ width: 90 }} type="number" value={p.value} onChange={(e) => setP({ ...p, value: +e.target.value })} aria-label="Value" /><input style={{ width: 90 }} type="number" value={p.days} onChange={(e) => setP({ ...p, days: +e.target.value })} aria-label="Days valid" />
          <button className="btn" disabled={p.title.length < 3} onClick={create}>Publish</button></div></div>
      <div className="scroll-x"><table><thead><tr><th>Offer</th><th>Code</th><th>Value</th><th>Used</th><th></th></tr></thead><tbody>{promos.map((x) => <tr key={x._id}><td>{x.title}</td><td><code>{x.code}</code></td><td>{x.type === 'percent' ? `${x.value}%` : `${x.value} EGP`}</td><td>{x.usedCount}</td><td><button className="btn sm ghost" onClick={() => run(() => api(`/promotions/${x._id}/active`, { method: 'PATCH', body: { active: !x.active } }), 'Updated')}>{x.active ? 'Disable' : 'Enable'}</button></td></tr>)}</tbody></table></div>
      <div className="card stack"><h3>Webhook subscribers</h3><p className="muted small">Every new offer is POSTed (HMAC-signed, 3 retries) to these URLs. Try one from webhook.site.</p>
        <div className="row"><input style={{ flex: 1, minWidth: 240 }} placeholder="https://example.com/hook" value={url} onChange={(e) => setUrl(e.target.value)} /><button className="btn" disabled={!url} onClick={() => run(() => api('/promotions/webhooks/subscriptions', { method: 'POST', body: { url } }).then(() => setUrl('')), 'Subscriber added')}>Add</button></div>
        {subs.map((s) => <div key={s._id} className="row between small"><span>{s.url} · failures: {s.failureCount}</span><button className="btn danger sm" onClick={() => run(() => api(`/promotions/webhooks/subscriptions/${s._id}`, { method: 'DELETE' }), 'Removed')}>Remove</button></div>)}</div>
      <div className="scroll-x"><h3>Outgoing deliveries</h3><table><thead><tr><th>When</th><th>URL</th><th>Status</th><th>Attempts</th></tr></thead><tbody>{deliv.map((d) => <tr key={d._id}><td>{new Date(d.createdAt).toLocaleTimeString()}</td><td>{d.url}</td><td><span className={`badge ${d.status === 'delivered' ? 'low' : 'high'}`}>{d.status}</span></td><td>{d.attempts}</td></tr>)}</tbody></table></div>
      <div className="scroll-x"><h3>Incoming order webhooks (loyalty)</h3><table><thead><tr><th>When</th><th>Event</th><th>Signature</th><th>Result</th></tr></thead><tbody>{logs.map((l) => <tr key={l._id}><td>{new Date(l.createdAt).toLocaleTimeString()}</td><td>{l.eventType}</td><td><span className={`badge ${l.signatureValid ? 'low' : 'high'}`}>{l.signatureValid ? 'valid' : 'invalid'}</span></td><td>{l.result}</td></tr>)}</tbody></table></div>
      <RenderTag mode="CSR" why="admin console refreshed in the browser" />
    </div>
  );
}
