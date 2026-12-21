import Link from 'next/link';
import { api, safe } from '@/lib/api';
import { CUISINES, offerText } from '@/lib/food';
import BreakModeWidget from '@/components/BreakModeWidget';
import RestaurantCard from '@/components/RestaurantCard';

export const revalidate = 60; // ISR: the home feed is the same for everyone, rebuilt at most once a minute

const BANNERS = [
  { t: 'Order with friends', d: 'Share a 4-letter code, everyone adds a meal, one person picks up the tray.', cta: 'Start a group order', href: '/restaurants', cls: 'b-ink', art: '👯' },
  { t: '100 points = 10 EGP', d: 'Every pickup earns points. Spend them at checkout.', cta: 'See my rewards', href: '/rewards', cls: 'b-tray', art: '🎁' },
  { t: 'Never miss a lecture', d: 'Add your timetable and we pick the pickup slot for you.', cta: 'Add my timetable', href: '/schedule', cls: 'b-green', art: '📅' },
];

export default async function Home() {
  const [list, top, promos] = await Promise.all([
    safe(api<any[]>('/restaurants', { revalidate: 60 }), []),
    safe(api<any[]>('/reviews/top-rated', { revalidate: 60 }), []),
    safe(api<any[]>('/promotions/active', { revalidate: 60 }), []),
  ]);
  const rating = Object.fromEntries(top.map((t) => [t.restaurantId, t]));
  const offer = offerText(promos);
  const open = list.filter((r) => r.isOpen);
  const fastest = [...open].sort((a, b) => a.etaMinutes - b.etaMinutes).slice(0, 6);
  const quiet = open.filter((r) => r.crowdLevel === 'low').length;

  return (
    <>
      <section className="fd-hero">
        <div className="fd-hero-text">
          <span className="fd-pill">📍 Pickup on campus · {open.length} kitchens open · {quiet} quiet right now</span>
          <h1>Hungry between lectures?</h1>
          <p>Order now, skip the queue, and pick it up hot at the break.</p>
          <form action="/restaurants" className="fd-search" role="search">
            <label htmlFor="home-q" className="sr-only">Search restaurants or dishes</label>
            <span aria-hidden>🔎</span>
            <input id="home-q" name="q" type="search" placeholder="Burger, coffee, Shawarma Corner…" autoComplete="off" />
            <button className="btn" type="submit">Search</button>
          </form>
          <div className="fd-quick">
            <Link href="/restaurants?sort=fastest">⚡ Ready in 10 min</Link>
            <Link href="/restaurants?quiet=1">🟢 Quiet kitchens</Link>
            <Link href="/offers">🏷️ Offers</Link>
            <Link href="/popular-meals">🔥 Popular</Link>
          </div>
        </div>
        <div className="fd-hero-side"><BreakModeWidget /></div>
      </section>

      <section className="section" aria-labelledby="crave">
        <div className="rail-head"><h2 id="crave">What are you craving?</h2></div>
        <div className="cuisines">
          {CUISINES.map((c) => (
            <Link key={c.key} href={`/restaurants?cat=${c.key}`} className="cuisine"><span className="cuisine-icon" aria-hidden>{c.emoji}</span><span>{c.label}</span></Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="deals">
        <div className="rail-head"><h2 id="deals">Today&apos;s deals</h2><Link href="/offers">See all</Link></div>
        <div className="rail banners">
          {promos.map((p) => (
            <div key={p._id} className="banner b-brand">
              <div><span className="banner-kicker">Promo code</span><h3>{p.title}</h3><p>{p.description}</p><span className="code">{p.code}</span></div>
              <span className="banner-art" aria-hidden>🏷️</span>
            </div>
          ))}
          {BANNERS.map((b) => (
            <Link key={b.t} href={b.href} className={`banner ${b.cls}`}>
              <div><h3>{b.t}</h3><p>{b.d}</p><span className="banner-cta">{b.cta} →</span></div>
              <span className="banner-art" aria-hidden>{b.art}</span>
            </Link>
          ))}
        </div>
      </section>

      {fastest.length > 0 && (
        <section className="section" aria-labelledby="fast">
          <div className="rail-head"><h2 id="fast">Ready fastest right now</h2><Link href="/restaurants?sort=fastest">See all</Link></div>
          <div className="rail">
            {fastest.map((r) => <RestaurantCard key={r.id} r={r} rating={rating[r.id]} offer={offer} compact />)}
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="all">
        <div className="rail-head"><h2 id="all">All restaurants</h2><Link href="/restaurants">Filter & sort</Link></div>
        {list.length === 0 ? <p className="muted">Restaurants are waking up. Refresh in a minute.</p> :
          <div className="rc-grid">{list.map((r) => <RestaurantCard key={r.id} r={r} rating={rating[r.id]} offer={offer} />)}</div>}
      </section>

      <section className="section" aria-labelledby="how">
        <div className="rail-head"><h2 id="how">How UniBite works</h2><Link href="/help/how-to-order">Full guide</Link></div>
        <div className="how">
          <div className="card"><h3>Pick a kitchen</h3><p className="muted small">See how busy it is and when your food can be ready.</p></div>
          <div className="card"><h3>Fill your tray</h3><p className="muted small">The menu is live: sold-out dishes grey out instantly.</p></div>
          <div className="card"><h3>Choose a time</h3><p className="muted small">Pick a slot, or let your timetable choose one.</p></div>
          <div className="card"><h3>Scan &amp; go</h3><p className="muted small">Get a ping when it is ready and show your QR code.</p></div>
        </div>
      </section>

      <section className="cta-band">
        <div><h2>Your next break starts now.</h2><p>Free student account. First order in under a minute, 10% off with WELCOME10.</p></div>
        <div className="row"><Link className="btn yellow lg" href="/register">Create account</Link><Link className="btn ghost lg" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.3)' }} href="/restaurants">Just browsing</Link></div>
      </section>
    </>
  );
}
