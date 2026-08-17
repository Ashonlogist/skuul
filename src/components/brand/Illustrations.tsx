import type { SVGProps } from 'react'

export function HeroIllustration({ className = '' }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 500 400" fill="none" className={className} aria-hidden="true">
      {/* Background circles */}
      <circle cx="250" cy="200" r="180" fill="url(#hero-grad)" opacity="0.08" />
      <circle cx="250" cy="200" r="120" fill="url(#hero-grad)" opacity="0.06" />

      {/* Book base */}
      <path d="M140 280 L250 260 L360 280 L360 320 L250 340 L140 320Z" fill="#1E3A5F" opacity="0.12" />
      <path d="M140 280 L250 260 L360 280 L360 320 L250 340 L140 320Z" stroke="#1E3A5F" strokeWidth="2" opacity="0.3" />
      <path d="M250 260 L250 340" stroke="#1E3A5F" strokeWidth="1" opacity="0.2" />

      {/* Pages */}
      <path d="M155 278 L250 260" stroke="#E5E1DA" strokeWidth="1" opacity="0.4" />
      <path d="M155 290 L250 272" stroke="#E5E1DA" strokeWidth="1" opacity="0.3" />
      <path d="M155 302 L250 284" stroke="#E5E1DA" strokeWidth="1" opacity="0.2" />

      {/* Student 1 - reading */}
      <g transform="translate(180, 160)">
        <circle cx="20" cy="20" r="18" fill="#D4A843" opacity="0.2" />
        <circle cx="20" cy="12" r="10" fill="#1E3A5F" opacity="0.15" />
        <rect x="8" y="24" width="24" height="30" rx="6" fill="#1E3A5F" opacity="0.12" />
        <path d="M12 36 L28 32" stroke="#D4A843" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
      </g>

      {/* Student 2 - phone */}
      <g transform="translate(280, 140)">
        <circle cx="20" cy="20" r="18" fill="#2D7D46" opacity="0.2" />
        <circle cx="20" cy="12" r="10" fill="#1E3A5F" opacity="0.15" />
        <rect x="8" y="24" width="24" height="30" rx="6" fill="#1E3A5F" opacity="0.12" />
        <rect x="16" y="30" width="8" height="14" rx="2" stroke="#D4A843" strokeWidth="1.5" fill="none" opacity="0.4" />
      </g>

      {/* Floating elements */}
      <g className="animate-float" style={{ animationDelay: '0s' }}>
        <rect x="100" y="120" width="30" height="22" rx="4" fill="#D4A843" opacity="0.15" />
        <path d="M106 128 h18M106 134 h12" stroke="#D4A843" strokeWidth="1" opacity="0.25" />
      </g>

      <g className="animate-float" style={{ animationDelay: '1s' }}>
        <circle cx="370" cy="110" r="12" fill="#2D7D46" opacity="0.15" />
        <path d="M365 110 h10M370 105 v10" stroke="#2D7D46" strokeWidth="1.5" strokeLinecap="round" opacity="0.25" />
      </g>

      <g className="animate-float" style={{ animationDelay: '0.5s' }}>
        <rect x="340" y="200" width="24" height="18" rx="3" fill="#1E3A5F" opacity="0.1" />
        <path d="M346 206 h12M346 212 h8" stroke="#1E3A5F" strokeWidth="0.8" opacity="0.2" />
      </g>

      {/* Stars / sparkles */}
      <circle cx="120" cy="80" r="3" fill="#D4A843" opacity="0.3" />
      <circle cx="380" cy="90" r="2" fill="#D4A843" opacity="0.25" />
      <circle cx="150" cy="350" r="2" fill="#2D7D46" opacity="0.2" />
      <circle cx="360" cy="340" r="3" fill="#1E3A5F" opacity="0.15" />

      {/* Graduation cap hint */}
      <g transform="translate(230, 80)">
        <path d="M20 10 L0 20 L20 30 L40 20Z" fill="#D4A843" opacity="0.2" />
        <path d="M10 22 v12 M30 22 v12" stroke="#D4A843" strokeWidth="1" opacity="0.15" />
      </g>

      <defs>
        <linearGradient id="hero-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A5F" />
          <stop offset="100%" stopColor="#D4A843" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function StepIllustration({ step, className, style }: { step: 1 | 2 | 3; className?: string; style?: React.CSSProperties }) {
  const colors = { 1: '#1E3A5F', 2: '#D4A843', 3: '#2D7D46' }
  const c = colors[step]

  if (step === 1) return (
    <svg viewBox="0 0 200 160" fill="none" className={className} style={style} aria-hidden="true">
      {/* Clipboard with check */}
      <rect x="50" y="30" width="100" height="110" rx="10" fill={c} opacity="0.1" stroke={c} strokeWidth="1.5" />
      <rect x="75" y="20" width="50" height="20" rx="5" fill={c} opacity="0.15" />
      <circle cx="100" cy="30" r="6" fill={c} opacity="0.2" />
      <path d="M70 65 L90 85 L130 55" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.4" />
      <path d="M70 95 h60M70 110 h40M70 125 h50" stroke={c} strokeWidth="1.5" strokeLinecap="round" opacity="0.2" />
    </svg>
  )

  if (step === 2) return (
    <svg viewBox="0 0 200 160" fill="none" className={className} style={style} aria-hidden="true">
      {/* Screen with video */}
      <rect x="30" y="25" width="140" height="95" rx="8" fill={c} opacity="0.08" stroke={c} strokeWidth="1.5" />
      <polygon points="85,55 85,95 120,75" fill={c} opacity="0.3" />
      <rect x="30" y="125" width="140" height="6" rx="3" fill={c} opacity="0.12" />
      {/* Connection dots */}
      <circle cx="55" cy="145" r="4" fill={c} opacity="0.2" />
      <circle cx="100" cy="145" r="4" fill={c} opacity="0.15" />
      <circle cx="145" cy="145" r="4" fill={c} opacity="0.2" />
      <path d="M59 145 h37M104 145 h37" stroke={c} strokeWidth="0.8" opacity="0.15" />
    </svg>
  )

  return (
    <svg viewBox="0 0 200 160" fill="none" className={className} style={style} aria-hidden="true">
      {/* Coins / earnings */}
      <ellipse cx="80" cy="110" rx="30" ry="10" fill={c} opacity="0.1" />
      <circle cx="80" cy="80" r="30" fill={c} opacity="0.08" stroke={c} strokeWidth="1.5" />
      <text x="80" y="85" textAnchor="middle" fill={c} fontSize="20" fontWeight="bold" opacity="0.4">GH₵</text>
      <circle cx="130" cy="90" r="20" fill={c} opacity="0.06" stroke={c} strokeWidth="1" />
      <circle cx="130" cy="90" r="12" fill={c} opacity="0.04" />
      <path d="M125 90 h10M130 85 v10" stroke={c} strokeWidth="1.5" strokeLinecap="round" opacity="0.3" />
      {/* Rising arrow */}
      <path d="M50 50 L50 30 L40 40 M50 30 L60 40" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.3" />
    </svg>
  )
}

export function FeatureIcon({ icon, className = '' }: { icon: string; className?: string }) {
  const iconPaths: Record<string, JSX.Element> = {
    reels: <><rect x="5" y="3" width="14" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" /><polygon points="10,9 10,15 14,12" fill="currentColor" opacity="0.4" /></>,
    courses: <><path d="M3 7l9 4 9-4M6 10.5V16c0 1 2.5 2 6 2s6-1 6-2v-5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></>,
    tests: <><path d="M6 3h12a1 1 0 0 1 1 1v16l-6-3-6 3V4a1 1 0 0 1 1-1z" stroke="currentColor" strokeWidth="1.5" /><path d="M10 8v3M9 11h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></>,
    marketplace: <><path d="M4 7h16l-1.5 8a2 2 0 0 1-2 1.5H7.5A2 2 0 0 1 5.5 15z" stroke="currentColor" strokeWidth="1.5" /><circle cx="9" cy="20" r="1.5" fill="currentColor" /><circle cx="15" cy="20" r="1.5" fill="currentColor" /><path d="M2 3h3l1 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></>,
    clubs: <><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></>,
    live: <><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" /><path d="M4 8a10 10 0 0 1 16 0M2 5a14 14 0 0 1 20 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" /></>,
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" width="28" height="28" className={className} aria-hidden="true">
      {iconPaths[icon] || <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  )
}
