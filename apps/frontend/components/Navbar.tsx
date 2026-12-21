'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearSession, useUser } from '@/lib/session';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import Logo from './Logo';

type L = { href: string; label: string; icon: string };
const PUBLIC: L[] = [
  { href: '/restaurants', label: 'Restaurants', icon: '🍽️' },
  { href: '/offers', label: 'Offers', icon: '🏷️' },
  { href: '/top-rated', label: 'Top rated', icon: '⭐' },
];
const BY_ROLE: Record<string, L[]> = {
  student: [
    { href: '/cart', label: 'Cart', icon: '🛒' },
    { href: '/orders', label: 'My orders', icon: '🧾' },
    { href: '/schedule', label: 'Schedule', icon: '📅' },
    { href: '/rewards', label: 'Rewards', icon: '🎁' },
  ],
  restaurant: [
    { href: '/restaurant/orders', label: 'Orders', icon: '🧾' },
    { href: '/restaurant/menu-manager', label: 'Menu', icon: '📋' },
    { href: '/restaurant/slots', label: 'Slots', icon: '⏰' },
  ],
  admin: [
    { href: '/admin', label: 'Admin', icon: '📊' },
    { href: '/admin/promotions', label: 'Promotions', icon: '🏷️' },
  ],
};
const TABBAR: L[] = [
  { href: '/', label: 'Home', icon: '🏠' },
  { href: '/restaurants', label: 'Eat', icon: '🍽️' },
  { href: '/cart', label: 'Cart', icon: '🛒' },
  { href: '/orders', label: 'Orders', icon: '🧾' },
  { href: '/rewards', label: 'Rewards', icon: '🎁' },
];

const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export default function Navbar() {
  const user = useUser();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = [...PUBLIC, ...(user ? BY_ROLE[user.role] || [] : [])];
  const isOn = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
  const cur = (href: string): 'page' | undefined => (isOn(href) ? 'page' : undefined);

  useEffect(() => setOpen(false), [path]);
  // students get a thumb-friendly bottom tab bar on phones
  useEffect(() => { document.body.classList.toggle('has-tabbar', user?.role === 'student'); }, [user]);

  const signOut = () => { clearSession(); router.push('/'); };

  return (
    <>
      <header className="nav">
        <nav className="nav-in" aria-label="Main">
          <Link href="/" className="brand" aria-label="UniBite home"><Logo id="nav-logo" /></Link>
          <div className="nav-links">
            {links.map((l) => <Link key={l.href} className="link" href={l.href} aria-current={cur(l.href)}>{l.label}</Link>)}
          </div>
          <span className="spacer" />
          <div className="nav-user">
            <ThemeToggle />
            {user?.role === 'student' && <NotificationBell />}
            {user ? <>
              <span className="who row" style={{ gap: '.55rem' }}>
                <span className="avatar" aria-hidden>{initials(user.name)}</span>
                <span style={{ display: 'grid', lineHeight: 1.15 }}><span className="small" style={{ fontWeight: 700 }}>{user.name}</span><span className="role-pill">{user.role}</span></span>
              </span>
              <button className="btn ghost sm who" onClick={signOut}>Sign out</button>
            </> : user === null && <>
              <Link className="btn ghost sm who" href="/login">Sign in</Link>
              <Link className="btn yellow sm who" href="/register">Create account</Link>
            </>}
            <button className="icon-btn menu-toggle" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? '✕' : '☰'}</button>
          </div>
        </nav>
        <div id="mobile-menu" className={`mobile-menu ${open ? 'open' : ''}`}>
          {links.map((l) => <Link key={l.href} className="link" href={l.href} aria-current={cur(l.href)}>{l.icon} {l.label}</Link>)}
          {user ? <button className="btn ghost" onClick={signOut} style={{ marginTop: '.5rem' }}>Sign out ({user.name})</button>
            : user === null && <div className="row" style={{ marginTop: '.5rem' }}><Link className="btn ghost" href="/login">Sign in</Link><Link className="btn yellow" href="/register">Create account</Link></div>}
        </div>
      </header>
      {user?.role === 'student' && (
        <nav className="tabbar" aria-label="Quick">
          {TABBAR.map((t) => <Link key={t.href} href={t.href} aria-current={cur(t.href)}><span aria-hidden>{t.icon}</span>{t.label}</Link>)}
        </nav>
      )}
    </>
  );
}
