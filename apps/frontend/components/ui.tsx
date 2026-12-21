import Link from 'next/link';

const CROWD: Record<string, string> = { low: 'Quiet', medium: 'Busy', high: 'Very busy' };

/** Crowd level: colour + text + bar height, so it never relies on colour alone. */
export function CrowdBadge({ level }: { level: string }) {
  return <span className={`badge ${level}`} title="How busy the kitchen is right now">{CROWD[level] || 'Quiet'}</span>;
}
export function CrowdMeter({ level }: { level: string }) {
  return <span className={`meter ${level}`} role="img" aria-label={`Crowd: ${CROWD[level] || 'Quiet'}`}><i /><i /><i /></span>;
}
export function StatusBadge({ status }: { status: string }) {
  const label = status === 'NoShow' ? 'Not picked up' : status;
  return <span className={`badge ${status}`}>{label}</span>;
}
export function Empty({ title, hint, href, cta, icon = '🍽️' }: { title: string; hint?: string; href?: string; cta?: string; icon?: string }) {
  return (
    <div className="card stack" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
      <div style={{ fontSize: '3rem' }} aria-hidden>{icon}</div>
      <h3>{title}</h3>{hint && <p className="muted" style={{ margin: '0 auto' }}>{hint}</p>}
      {href && <div><Link className="btn" href={href}>{cta || 'Go'}</Link></div>}
    </div>
  );
}
export function PageHead({ eyebrow, title, sub, children }: { eyebrow?: string; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
export function Skeleton({ h = 18, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r }} aria-hidden />;
}
/** Small footer on every page that tells which Next.js rendering method produced it (shows the method and the reason). */
export function RenderTag({ mode, why }: { mode: 'CSR' | 'SSR' | 'SSG' | 'ISR'; why: string }) {
  return <p className="render-tag"><b>Rendering: {mode}</b> · {why}</p>;
}
export const Note = ({ kind = 'info', children }: { kind?: 'info' | 'err' | 'ok'; children: any }) =>
  <div role={kind === 'err' ? 'alert' : 'status'} className={`note ${kind === 'err' ? 'err' : kind === 'ok' ? 'ok' : ''}`}><div>{children}</div></div>;
