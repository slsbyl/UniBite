import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { Empty, RenderTag } from '@/components/ui';

export const dynamic = 'force-dynamic'; // SSR (reviews are public, so search engines can read them)

export default async function Reviews({ params }: { params: { id: string } }) {
  let r: any; try { r = await api(`/restaurants/${params.id}`, { noStore: true }); } catch { notFound(); }
  const [list, sum]: any[] = await Promise.all([api(`/reviews/restaurant/${params.id}`, { noStore: true }).catch(() => []), api(`/reviews/restaurant/${params.id}/summary`, { noStore: true }).catch(() => null)]);
  return (
    <div className="stack">
      <h1>Reviews · {r.name}</h1>
      {sum && <div className="card row between"><div><div className="big-no">★ {sum.average}</div><div className="muted small">{sum.count} verified reviews</div></div>
        <div>{[5, 4, 3, 2, 1].map((s) => <div key={s} className="small row" style={{ gap: '.4rem' }}>{s}★ <span style={{ display: 'inline-block', height: 8, width: 120, background: '#e4e9f0', borderRadius: 4 }}><span style={{ display: 'block', height: '100%', width: `${sum.count ? (sum.distribution[s] / sum.count) * 100 : 0}%`, background: 'var(--tray-dark)', borderRadius: 4 }} /></span> {sum.distribution[s]}</div>)}</div></div>}
      {list.length === 0 ? <Empty title="No reviews yet" hint="Only students who picked up an order can review it." href={`/restaurants/${params.id}`} cta="Back to menu" /> :
        list.map((v: any) => (
          <div key={v._id} className="card"><div className="row between"><b>{v.userName}</b><span>{'★'.repeat(v.rating)}<span className="muted">{'★'.repeat(5 - v.rating)}</span></span></div>
            {v.comment && <p>{v.comment}</p>}<div className="small muted">{v.itemRatings?.map((i: any) => `${i.name} ${i.rating}★`).join(' · ')}</div>
            {v.reply && <div className="note" style={{ marginTop: '.5rem' }}><b>Restaurant reply:</b> {v.reply}</div>}</div>))}
      <Link href={`/restaurants/${params.id}`}>Back to menu</Link>
      <RenderTag mode="SSR" why="public content that changes with every new review and should be indexable, so it is rendered on the server per request" />
    </div>
  );
}
