// Bundled vector art for the visitor site: desert contours, an eight-point star lattice and an arch.
// No photos and no network: every motif is inline SVG, so the site still reads on a weak connection.
// All art is decorative (aria-hidden); the page makes sense without it.

/** Gold connection waves from the brand book. Placeholder until 08-Brand/final has the logo. */
export function Waves({ className = 'waves' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <circle cx="8" cy="32" r="3.2" fill="currentColor" />
      <path d="M8 22a10 10 0 0 1 10 10" />
      <path d="M8 14a18 18 0 0 1 18 18" />
      <path d="M8 6a26 26 0 0 1 26 26" />
    </svg>
  )
}

/** Topographic lines, like a dune map. Stroke colour comes from CSS (currentColor). */
export function Contours({ className, lines = 9 }: { className?: string; lines?: number }) {
  const paths = Array.from({ length: lines }, (_, i) => {
    const y = 40 + i * 34
    const a = 18 + (i % 3) * 9
    return `M-20 ${y} C 120 ${y - a}, 220 ${y + a * 1.4}, 360 ${y - a * 0.4} S 560 ${y + a}, 680 ${y - a * 0.8} S 860 ${y + a * 0.6}, 940 ${y}`
  })
  return (
    <svg className={className} viewBox="0 0 920 360" preserveAspectRatio="none" aria-hidden>
      {paths.map((d, i) => <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={i % 4 === 0 ? 1.4 : 0.8} />)}
    </svg>
  )
}

/** Eight-point star (khatam) lattice, used at low contrast as a surface pattern. */
export function StarLattice({ className, id = 'lattice' }: { className?: string; id?: string }) {
  return (
    <svg className={className} aria-hidden>
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.9">
            <rect x="16" y="16" width="24" height="24" />
            <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
            <path d="M0 28h4M52 28h4M28 0v4M28 52v4" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

/** A pointed arch framing dunes and a crescent: the hero illustration. No status, no fake data. */
export function ArchScene({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 360 440" aria-hidden>
      <defs>
        <clipPath id="arch-clip">
          <path d="M20 440V190C20 95 100 30 180 10c80 20 160 85 160 180v250z" />
        </clipPath>
        <linearGradient id="arch-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6eed8" />
          <stop offset="1" stopColor="#efe4c8" />
        </linearGradient>
      </defs>
      <g clipPath="url(#arch-clip)">
        <rect width="360" height="440" fill="url(#arch-sky)" />
        <circle cx="250" cy="118" r="26" fill="#c8a13b" opacity="0.9" />
        <circle cx="262" cy="110" r="24" fill="#f3ead2" />
        <path d="M0 300C80 262 150 292 220 270s110-30 140-18V440H0z" fill="#d9c79c" />
        <path d="M0 340c70-30 140-6 200-26s110-26 160-10V440H0z" fill="#b99d63" />
        <path d="M0 382c90-24 170 2 240-14s90-10 120-2V440H0z" fill="#006b3c" />
        <path d="M0 410c80-16 180 6 260-8 40-7 80-4 100 0V440H0z" fill="#0c2d21" />
        <g stroke="#0c2d21" strokeOpacity="0.18" fill="none">
          <path d="M0 318c70-20 150 6 220-14s110-18 140-8" />
          <path d="M0 360c80-22 150 4 220-12s100-16 140-6" />
        </g>
      </g>
      <path d="M20 440V190C20 95 100 30 180 10c80 20 160 85 160 180v250" fill="none" stroke="#c8a13b" strokeWidth="2" />
      <path d="M36 440V194C36 108 108 50 180 30c72 20 144 78 144 164v246" fill="none" stroke="#c8a13b" strokeWidth="0.8" strokeOpacity="0.7" />
    </svg>
  )
}

export const ICONS: Record<string, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
  pin: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2.2-2.5 4M12 17h.01',
  sms: 'M4 5h16v11H9l-5 4zM8 10h8M8 13h5',
  voice: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  host: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74',
  guardian: 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4',
  device: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M11 18h2',
  desk: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  check: 'M20 6 9 17l-5-5',
  x: 'M6 6l12 12M18 6 6 18',
  signal: 'M4 20v-3M9 20v-7M14 20V9M19 20V4',
  nosignal: 'M4 20v-3M9 20v-7M14 20V9M19 20V4M3 3l18 18',
  sim: 'M7 3h7l5 5v13H7zM10 12h4v5h-4z',
  wallet: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 7l3-4h11v4M16 14h.01',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  eyeoff: 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.6M6.6 6.6C4.2 8.2 3 12 3 12s4 6 9 6a9 9 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
}

export function Ico({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name] ?? ''} />
    </svg>
  )
}
