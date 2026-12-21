'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, money } from '@/lib/api';
import { MENU_SSE } from '@/lib/config';
import { useUser } from '@/lib/session';
import { CrowdMeter, Note } from './ui';
import { CROWD_LABEL } from '@/lib/food';

const TAG_ICON: Record<string, string> = { Popular: '🔥', New: '✨', Spicy: '🌶️', Vegan: '🌱', Vegetarian: '🥕', 'High protein': '💪', Share: '👯' };

/** M1 real-time feature (SSE): the menu and the crowd indicator update without refreshing the page. */
export default function LiveMenu({ restaurant, initialMenu }: { restaurant: any; initialMenu: { categories: any[]; items: any[] } }) {
  const user = useUser();
  const [items, setItems] = useState<any[]>(initialMenu.items);
  const [crowd, setCrowd] = useState({ level: restaurant.crowdLevel, eta: restaurant.etaMinutes });
  const [connected, setConnected] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [lines, setLines] = useState<any[]>([]);
  const [conflict, setConflict] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [active, setActive] = useState<string>('');
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const es = new EventSource(`${MENU_SSE}/menu/stream?restaurantId=${restaurant.id}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    const patch = (e: MessageEvent) => {
      const d = JSON.parse(e.data).data;
      setItems((list) => list.map((i) => (i._id === d._id ? { ...i, ...d } : i)));
      setFlashId(d._id);
      if (e.type === 'item.soldout') setFlash(`${d.name || 'An item'} just sold out`);
      if (e.type === 'item.restocked') setFlash(`${d.name || 'An item'} is back on the menu`);
    };
    ['item.soldout', 'item.restocked', 'stock.updated', 'price.changed', 'item.updated'].forEach((t) => es.addEventListener(t, patch as any));
    es.addEventListener('crowd.updated', (e: any) => { const d = JSON.parse(e.data).data; setCrowd((c) => ({ level: d.crowdLevel, eta: d.etaMinutes ?? c.eta })); });
    return () => es.close();
  }, [restaurant.id]);

  useEffect(() => { if (flash) { const t = setTimeout(() => { setFlash(null); setFlashId(null); }, 4000); return () => clearTimeout(t); } }, [flash]);
  useEffect(() => { if (msg?.kind === 'ok') { const t = setTimeout(() => setMsg(null), 2200); return () => clearTimeout(t); } }, [msg]);

  const loadCart = () => api('/cart').then((c: any) => setLines(c?.restaurantId === restaurant.id ? c.items || [] : [])).catch(() => {});
  useEffect(() => { if (user?.role === 'student') loadCart(); }, [user]);

  async function add(item: any, replace = false) {
    if (!user) { setMsg({ kind: 'err', text: 'Sign in as a student to add dishes.' }); return; }
    setBusy(item._id); setConflict(null);
    try {
      await api('/cart/items', { method: 'POST', body: { itemId: item._id, qty: 1, replace } });
      setMsg({ kind: 'ok', text: `${item.name} added to your tray` });
      loadCart();
    } catch (e: any) {
      if (e.status === 409) setConflict(item);
      else setMsg({ kind: 'err', text: e.message });
    } finally { setBusy(null); }
  }
  async function dec(item: any, qty: number) {
    setBusy(item._id);
    try { await api(`/cart/items/${item._id}`, { method: 'PATCH', body: { qty: qty - 1 } }); loadCart(); }
    catch (e: any) { setMsg({ kind: 'err', text: e.message }); } finally { setBusy(null); }
  }

  const cats = [...initialMenu.categories, { _id: 'none', name: 'More' }];
  const term = q.trim().toLowerCase();
  const visible = useMemo(() => items.filter((i) => !term || `${i.name} ${i.description} ${(i.tags || []).join(' ')}`.toLowerCase().includes(term)), [items, term]);
  const inCat = (c: any) => visible.filter((i) => (c._id === 'none' ? !i.categoryId || !initialMenu.categories.some((x) => x._id === i.categoryId) : i.categoryId === c._id));
  const shownCats = cats.filter((c) => inCat(c).length);
  const qtyOf = (id: string) => lines.find((l) => l.itemId === id)?.qty || 0;
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);

  // Scroll-spy: highlight the section tab you are reading, and keep it visible in the tab strip.
  useEffect(() => {
    const els = shownCats.map((c) => document.getElementById(`cat-${c._id}`)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActive(top.target.id.slice(4));
    }, { rootMargin: '-150px 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [shownCats.map((c) => c._id).join()]);
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>(`[data-cat="${active}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [active]);

  return (
    <div className="stack" style={{ marginTop: '1rem' }}>
      <div className="live-strip">
        <span className={`rc-crowd ${crowd.level}`}><CrowdMeter level={crowd.level} />{CROWD_LABEL[crowd.level] || 'Quiet'} kitchen</span>
        <span>⏱ Ready in about <b>{crowd.eta} min</b></span>
        <span className={connected ? 'live' : 'small muted'} style={{ marginLeft: 'auto' }}>{connected ? 'Live menu' : 'Reconnecting…'}</span>
      </div>

      <div className="menu-tools">
        <label className="search" style={{ margin: 0 }}><span className="sr-only">Search the menu</span><input type="search" placeholder={`Search in ${restaurant.name}…`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <nav className="tabs" aria-label="Menu sections" ref={tabsRef}>
          {shownCats.map((c) => <a key={c._id} data-cat={c._id} href={`#cat-${c._id}`} aria-current={active === c._id ? 'true' : undefined}>{c.name}</a>)}
        </nav>
      </div>

      <div aria-live="polite" className="stack">
        {flash && <Note>{flash}</Note>}
        {msg && <Note kind={msg.kind}>{msg.text}{msg.kind === 'err' && !user && <> <Link href="/login">Sign in</Link></>}</Note>}
        {conflict && <Note kind="err"><b>Your tray has food from another restaurant.</b> One order = one pickup counter.
          <div className="row" style={{ marginTop: '.5rem' }}><button className="btn sm" onClick={() => add(conflict, true)}>Start a new tray with {conflict.name}</button><button className="btn ghost sm" onClick={() => setConflict(null)}>Keep my tray</button></div></Note>}
      </div>

      {items.length === 0 && <p className="muted">This menu is empty for now.</p>}
      {term && visible.length === 0 && <p className="muted">No dish matches “{q}”.</p>}
      {shownCats.map((c) => {
        const list = inCat(c);
        return (
          <section key={c._id} id={`cat-${c._id}`} className="menu-sec" aria-labelledby={`h-${c._id}`}>
            <h2 id={`h-${c._id}`}>{c.name} <span>{list.length}</span></h2>
            <div className="dish-grid">
              {list.map((i) => {
                const qty = qtyOf(i._id);
                return (
                  <article key={i._id} className={`dish-card ${i.isAvailable ? '' : 'out'} ${flashId === i._id ? 'flash' : ''} ${qty ? 'in-tray' : ''}`}>
                    <div className="dish-text">
                      <h3>{i.name}</h3>
                      <p>{i.description}</p>
                      <div className="dish-tags">
                        {(i.tags || []).map((t: string) => <span key={t} className={`dtag t-${t.split(' ')[0].toLowerCase()}`}>{TAG_ICON[t] || '•'} {t}</span>)}
                        <span className="dtag plain">⏱ {i.prepMinutes} min</span>
                      </div>
                      <div className="dish-foot">
                        <b className="price">{money(i.price)}</b>
                        {!i.isAvailable ? <span className="badge high">Sold out</span> : i.stock <= 5 && <span className="badge high plain">Only {i.stock} left</span>}
                      </div>
                    </div>
                    <div className="dish-pic">
                      <span aria-hidden>{i.emoji}</span>
                      {user?.role !== 'restaurant' && user?.role !== 'admin' && i.isAvailable && (qty ? (
                        <div className="stepper" role="group" aria-label={`${i.name} quantity`}>
                          <button onClick={() => dec(i, qty)} disabled={busy === i._id} aria-label={`Remove one ${i.name}`}>−</button>
                          <b aria-live="polite">{qty}</b>
                          <button onClick={() => add(i)} disabled={busy === i._id || qty >= 20} aria-label={`Add one more ${i.name}`}>+</button>
                        </div>
                      ) : (
                        <button className="add-btn" onClick={() => add(i)} disabled={busy === i._id} aria-label={`Add ${i.name} to tray`}>{busy === i._id ? '…' : '+'}</button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      {user === null && <Note>Sign in as a student to order. <Link href="/login">Sign in</Link></Note>}

      {count > 0 && (
        <Link href="/cart" className="cart-bar" aria-label={`View tray: ${count} items, ${money(total)}`}>
          <span className="count">{count}</span><span><b>View your tray</b><div className="small" style={{ opacity: .8 }}>{restaurant.name}</div></span><span className="go-pill">{money(total)} →</span>
        </Link>
      )}
    </div>
  );
}
