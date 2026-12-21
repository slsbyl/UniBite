import Link from 'next/link';
import { CROWD_LABEL, coverOf } from '@/lib/food';
import { CrowdMeter } from './ui';

type Props = { r: any; rating?: { average: number; count: number }; offer?: string | null; compact?: boolean };

/** Food-app style restaurant card: colour cover, logo tile, rating, ready time, crowd and offer at a glance. */
export default function RestaurantCard({ r, rating, offer, compact }: Props) {
  const label = `${r.name}, ${r.description || ''}. ${rating?.count ? `Rated ${rating.average} of 5. ` : ''}Ready in about ${r.etaMinutes} minutes. ${CROWD_LABEL[r.crowdLevel] || 'Quiet'}.${r.isOpen ? '' : ' Closed.'}`;
  return (
    <Link href={`/restaurants/${r.id || r._id}`} className={`rc ${compact ? 'compact' : ''} ${r.isOpen ? '' : 'is-closed'}`} aria-label={label}>
      <div className="rc-cover" style={{ background: coverOf(r.id || r._id) }}>
        <span className="rc-art" aria-hidden>{r.emoji}</span>
        {offer && r.isOpen && <span className="rc-offer">🏷️ {offer}</span>}
        <span className="rc-eta">⏱ {r.etaMinutes} min</span>
        {!r.isOpen && <span className="rc-closed">Closed now</span>}
      </div>
      <div className="rc-body">
        <span className="rc-logo" aria-hidden>{r.emoji}</span>
        <div className="rc-top">
          <h3>{r.name}</h3>
          {rating?.count ? <span className="rc-rate">★ {rating.average}<small>({rating.count})</small></span> : <span className="rc-rate new">New</span>}
        </div>
        <div className="rc-cuisine">{r.description}</div>
        <div className="rc-meta">
          <span>📍 {r.building}</span>
          <span className={`rc-crowd ${r.crowdLevel}`}><CrowdMeter level={r.crowdLevel} />{CROWD_LABEL[r.crowdLevel] || 'Quiet'}</span>
        </div>
      </div>
    </Link>
  );
}
