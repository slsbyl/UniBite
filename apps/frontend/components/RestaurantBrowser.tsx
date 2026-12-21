'use client';
import { useEffect, useMemo, useState } from 'react';
import { CUISINES, matchesCuisine } from '@/lib/food';
import RestaurantCard from './RestaurantCard';

type Sort = 'recommended' | 'fastest' | 'quietest' | 'rating' | 'name';
const RANK: Record<string, number> = { low: 0, medium: 1, high: 2 };

/** Client-side search + filters on top of the ISR list (no extra request: the data is already on the page). */
export default function RestaurantBrowser({ list, ratings, offer }: { list: any[]; ratings: Record<string, any>; offer: string | null }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [quietOnly, setQuietOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('recommended');

  // Links from the home page carry ?q=, ?cat=, ?sort= and ?quiet= (read once, so the page itself stays ISR).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('q')) setQ(p.get('q')!);
    if (p.get('cat')) setCat(p.get('cat')!);
    if (p.get('quiet')) setQuietOnly(true);
    const s = p.get('sort') as Sort | null;
    if (s) setSort(s);
  }, []);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const score = (r: any) => (r.isOpen ? 0 : 100) + RANK[r.crowdLevel] * 5 + r.etaMinutes - (ratings[r.id]?.average || 0);
    return list
      .filter((r) => !term || `${r.name} ${r.building} ${r.description}`.toLowerCase().includes(term))
      .filter((r) => !cat || matchesCuisine(r, cat))
      .filter((r) => !openOnly || r.isOpen)
      .filter((r) => !quietOnly || r.crowdLevel === 'low')
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name);
        if (sort === 'quietest') return RANK[a.crowdLevel] - RANK[b.crowdLevel];
        if (sort === 'fastest') return a.etaMinutes - b.etaMinutes;
        if (sort === 'rating') return (ratings[b.id]?.average || 0) - (ratings[a.id]?.average || 0);
        return score(a) - score(b);
      });
  }, [list, ratings, q, cat, openOnly, quietOnly, sort]);

  const clear = () => { setQ(''); setCat(''); setOpenOnly(false); setQuietOnly(false); setSort('recommended'); };
  const filtered = q || cat || openOnly || quietOnly;

  return (
    <>
      <div className="cuisines small-tiles" role="group" aria-label="Cuisine">
        <button className="cuisine" aria-pressed={!cat} onClick={() => setCat('')}><span className="cuisine-icon" aria-hidden>🍽️</span><span>All</span></button>
        {CUISINES.map((c) => (
          <button key={c.key} className="cuisine" aria-pressed={cat === c.key} onClick={() => setCat(cat === c.key ? '' : c.key)}>
            <span className="cuisine-icon" aria-hidden>{c.emoji}</span><span>{c.label}</span>
          </button>
        ))}
      </div>

      <div className="toolbar" role="search">
        <label className="search" style={{ margin: 0 }}><span className="sr-only">Search restaurants</span>
          <input type="search" placeholder="Search a restaurant, food or building…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="chip" aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)}>Open now</button>
        <button className="chip" aria-pressed={quietOnly} onClick={() => setQuietOnly(!quietOnly)}>🟢 Quiet only</button>
        <label style={{ margin: 0 }}><span className="sr-only">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: 'auto' }}>
            <option value="recommended">Recommended</option><option value="fastest">Fastest first</option><option value="quietest">Quietest first</option><option value="rating">Top rated</option><option value="name">A to Z</option>
          </select>
        </label>
      </div>
      <div className="row between" style={{ marginBottom: '.75rem' }}>
        <p className="small muted" aria-live="polite" style={{ margin: 0 }}>{shown.length} of {list.length} restaurants</p>
        {filtered && <button className="btn ghost sm" onClick={clear}>Clear filters</button>}
      </div>
      {shown.length === 0 ? <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}><div style={{ fontSize: '2.5rem' }} aria-hidden>🔎</div><h3>No match</h3><p className="muted" style={{ margin: '0 auto 1rem' }}>Try another word or clear the filters.</p><button className="btn" onClick={clear}>Show all restaurants</button></div> :
        <div className="rc-grid">{shown.map((r) => <RestaurantCard key={r.id} r={r} rating={ratings[r.id]} offer={offer} />)}</div>}
    </>
  );
}
