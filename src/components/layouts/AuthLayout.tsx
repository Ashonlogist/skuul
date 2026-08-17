import { type ReactNode } from 'react'
import { Brand } from './AppLayout'
import { ThemeToggle } from '../ui/ThemeToggle'
import { Dwennimmen, AdinkraPattern } from '../brand/Adinkra'
import { HeroIllustration } from '../brand/Illustrations'

export function AuthLayout({ children, hero = true, title, subtitle }: { children: ReactNode; hero?: boolean; title?: string; subtitle?: string }) {
  return (
    <div className="app auth-split">
      {hero && (
        <div className="hero" style={{
          background: 'linear-gradient(160deg, var(--primary) 0%, #2A5A8F 50%, #3A7BC0 100%)',
          color: '#fff', position: 'relative', overflow: 'hidden',
        }}>
          <AdinkraPattern />
          <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2 }}>
            <ThemeToggle />
          </div>
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: '100%' }}>
            <div className="brand-logo" style={{ width: 64, height: 64, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,0.15)', boxShadow: '0 4px 24px rgba(0,0,0,0.2)' }}>
              <Dwennimmen size={32} />
            </div>
            <span className="hero-badge" style={{
              background: 'rgba(212,168,67,0.2)', backdropFilter: 'blur(8px)',
              color: '#E8C36A', fontSize: '0.6875rem', fontWeight: 700, padding: '5px 14px',
              borderRadius: 999, letterSpacing: 0.5,
            }}>
              Akwaaba · Twi · Ga · Eʋegbe
            </span>
            <h1 style={{ fontSize: 'clamp(1.25rem, 3vw, 1.75rem)', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
              {title ?? 'Skuul'}
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9375rem', maxWidth: 280, lineHeight: 1.5 }}>
              {subtitle ?? 'Students teach, students learn.'}
            </p>
            <div style={{ marginTop: 16, opacity: 0.6 }}>
              <HeroIllustration style={{ width: 200, height: 'auto' }} />
            </div>
          </div>
          {/* Decorative orbs */}
          <div style={{ position: 'absolute', right: -40, top: -40, width: 160, height: 160, borderRadius: '50%', background: 'rgba(212,168,67,0.12)', filter: 'blur(40px)' }} />
          <div style={{ position: 'absolute', left: -30, bottom: -40, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', filter: 'blur(30px)' }} />
        </div>
      )}
      <main className="app-main no-nav" style={{ background: 'var(--bg)' }}>
        {children}
      </main>
    </div>
  )
}
