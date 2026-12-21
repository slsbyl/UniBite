/**
 * UniBite mark: a plate that is also a clock (order in the lecture, eat at the break)
 * with a bite taken out of it. Pure SVG, so it stays sharp at any size and needs no image request.
 */
export function LogoMark({ size = 36, id = 'ub' }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden focusable="false" style={{ flex: 'none', display: 'block' }}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFD25A" />
          <stop offset=".55" stopColor="#FF8A3D" />
          <stop offset="1" stopColor="#E8590C" />
        </linearGradient>
        <mask id={`${id}-bite`}>
          <rect width="40" height="40" fill="#fff" />
          <circle cx="29.4" cy="10.6" r="4.2" fill="#000" />
          <circle cx="33.2" cy="16.4" r="3.3" fill="#000" />
          <circle cx="24.4" cy="8.2" r="2.9" fill="#000" />
        </mask>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${id}-bg)`} />
      <rect x="1" y="1" width="38" height="38" rx="11" fill="none" stroke="#fff" strokeOpacity=".25" />
      <g mask={`url(#${id}-bite)`}>
        <circle cx="19.5" cy="21.5" r="12.5" fill="#fff" />
        <circle cx="19.5" cy="21.5" r="9.2" fill="none" stroke="#FFE7D6" strokeWidth="1.4" />
      </g>
      <path d="M19.5 15.2v6.6l4.4 2.8" fill="none" stroke="#14161F" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19.5" cy="21.8" r="1.6" fill="#E8590C" />
    </svg>
  );
}

/** Mark + wordmark. `tone` = colour of "Uni" (light on the dark nav, ink elsewhere). */
export default function Logo({ size = 36, tone = 'light', id }: { size?: number; tone?: 'light' | 'dark'; id?: string }) {
  return (
    <span className="logo">
      <LogoMark size={size} id={id} />
      <span className="logo-word" style={{ color: tone === 'light' ? '#fff' : 'var(--ink)' }}>
        Uni<span className="logo-bite">Bite</span>
      </span>
    </span>
  );
}
