import { type ReactNode } from 'react'
import { Brand } from './AppLayout'
import { ThemeToggle } from '../ui/ThemeToggle'

export function AuthLayout({ children, hero = true, title, subtitle }: { children: ReactNode; hero?: boolean; title?: string; subtitle?: string }) {
  return (
    <div className="app auth-split">
      {hero && (
        <div className="hero">
          <ThemeToggle />
          <span className="brand-logo" style={{ width: 52, height: 52, margin: '0 auto', display: 'grid', placeItems: 'center' }}>
            <Brand compact />
          </span>
          <span className="hero-badge">Akwaaba · Twi · Ga · Eʋegbe</span>
          <h1>{title ?? 'Skuul'}</h1>
          <p>{subtitle ?? 'Students teach, students learn.'}</p>
        </div>
      )}
      <main className="app-main no-nav">
        {children}
      </main>
    </div>
  )
}
