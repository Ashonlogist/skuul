import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Brand } from '../../components/layouts/AppLayout'
import { ThemeToggle } from '../../components/ui/ThemeToggle'

export function LandingPage() {
  const { t } = useTranslation()

  return (
    <div className="app">
      <header className="topbar" style={{ justifyContent: 'space-between' }}>
        <Brand compact />
        <div className="topbar-actions">
          <ThemeToggle />
        </div>
      </header>

      <main className="app-main no-nav">
        <section className="hero landing-hero" style={{ borderRadius: 0 }}>
          <span className="brand-logo" style={{ width: 64, height: 64, margin: '0 auto 12px', display: 'grid', placeItems: 'center' }}>
            <Brand compact />
          </span>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>{t('landing.heroTitle')}</h1>
          <p style={{ fontSize: 15, lineHeight: 1.5, maxWidth: 480, margin: '0 auto 20px', color: 'rgba(255,255,255,0.85)' }}>
            {t('landing.heroSubtitle')}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/auth?mode=signup" className="btn btn-primary btn-lg">{t('landing.getStarted')}</Link>
            <Link to="/auth?mode=signin" className="btn btn-outline btn-lg" style={{ borderColor: 'rgba(255,255,255,0.3)', color: '#fff' }}>{t('landing.signIn')}</Link>
          </div>
        </section>

        <section className="landing-steps" style={{ padding: '28px 16px' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20, textAlign: 'center', gridColumn: '1 / -1' }}>{t('landing.howItWorks')}</h2>
          {[
            { n: 1, title: t('landing.step1Title'), desc: t('landing.step1Desc') },
            { n: 2, title: t('landing.step2Title'), desc: t('landing.step2Desc') },
            { n: 3, title: t('landing.step3Title'), desc: t('landing.step3Desc') },
          ].map((s) => (
            <div key={s.n} className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <span style={{
                width: 36, height: 36, borderRadius: '50%', background: 'var(--blue-700)',
                color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800,
                fontSize: 16, flexShrink: 0,
              }}>{s.n}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{s.title}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.4 }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </section>

        <footer className="landing-footer" style={{ padding: '20px 16px 32px', borderTop: '1px solid var(--line)', textAlign: 'center' }}>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
            <span className="small faint">{t('landing.footerAbout')}</span>
            <span className="small faint">{t('landing.footerPrivacy')}</span>
            <span className="small faint">{t('landing.footerTerms')}</span>
            <span className="small faint">{t('landing.footerContact')}</span>
          </div>
          <div className="small faint">© 2026 Skuul</div>
        </footer>
      </main>
    </div>
  )
}
