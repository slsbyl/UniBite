import Logo from './Logo';
/** Two-panel layout shared by sign in and register: brand story on the left, the form on the right. */
export default function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', maxWidth: 940, margin: '1rem auto' }}>
      <aside style={{ padding: '2.5rem', color: '#fff', background: 'radial-gradient(circle at 15% 0%, rgba(255,201,60,.45), transparent 45%), radial-gradient(circle at 100% 100%, rgba(232,89,12,.55), transparent 50%), #14161f', display: 'grid', alignContent: 'space-between', gap: '2rem' }}>
        <div>
          <div style={{ marginBottom: '1.25rem' }}><Logo size={44} id="auth-logo" /></div>
          <h2 style={{ color: '#fff', fontSize: '2rem' }}>Skip the queue.<br />Keep your break.</h2>
          <p style={{ color: '#c9cedb' }}>Order from any campus kitchen during the lecture and collect it with a QR code the minute you walk out.</p>
        </div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '.7rem', color: '#e6e8ef', fontSize: '.95rem' }}>
          <li>📡 Live order tracking</li><li>📅 Pickup slots that fit your timetable</li><li>🎁 Points on every pickup</li>
        </ul>
      </aside>
      <div style={{ padding: '2.5rem' }}>
        <h1 style={{ fontSize: '2rem' }}>{title}</h1>
        <p className="muted">{sub}</p>
        {children}
      </div>
    </div>
  );
}
