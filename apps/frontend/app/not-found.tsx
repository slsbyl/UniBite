import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '4rem 1.5rem', maxWidth: 560, margin: '2rem auto' }}>
      <div style={{ fontSize: '4rem' }} aria-hidden>🍽️</div>
      <h1>This plate is empty</h1>
      <p className="muted" style={{ margin: '0 auto 1.5rem' }}>The page you are looking for does not exist or was moved.</p>
      <div className="row" style={{ justifyContent: 'center' }}><Link className="btn" href="/restaurants">Browse restaurants</Link><Link className="btn ghost" href="/">Home</Link></div>
    </div>
  );
}
