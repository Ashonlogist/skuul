import type { SVGProps } from 'react'

export function Dwennimmen({ size = 48, className = '' }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M24 6C18 6 13 11 13 17c0 4 2 7 5 9l-5 9c-1 2 0 4 2 4h16c2 0 3-2 2-4l-5-9c3-2 5-5 5-9 0-6-5-11-11-11z"
        fill="currentColor" opacity="0.15"
      />
      <path
        d="M24 8c-5 0-9 4-9 9 0 3 2 6 4 8l-4 8c-1 1 0 3 1 3h16c1 0 2-2 1-3l-4-8c2-2 4-5 4-8 0-5-4-9-9-9z"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
      <path
        d="M18 24h12M24 16v16M20 14l4-4 4 4M20 34l4 4 4-4"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.6"
      />
    </svg>
  )
}

export function AdinkraPattern({ className = '' }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <defs>
        <pattern id="adinkra-tile" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
          <circle cx="40" cy="40" r="16" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.12" />
          <circle cx="40" cy="40" r="8" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.08" />
          <path d="M40 24v32M24 40h32" stroke="currentColor" strokeWidth="0.5" opacity="0.06" />
          <circle cx="40" cy="40" r="2" fill="currentColor" opacity="0.06" />
          <circle cx="0" cy="0" r="4" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.04" />
          <circle cx="80" cy="0" r="4" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.04" />
          <circle cx="0" cy="80" r="4" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.04" />
          <circle cx="80" cy="80" r="4" stroke="currentColor" strokeWidth="0.5" fill="none" opacity="0.04" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#adinkra-tile)" />
    </svg>
  )
}
