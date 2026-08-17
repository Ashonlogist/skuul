import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Brand } from '../../components/layouts/AppLayout'
import { ThemeToggle } from '../../components/ui/ThemeToggle'
import { Dwennimmen } from '../../components/brand/Adinkra'
import { HeroIllustration, StepIllustration, FeatureIcon } from '../../components/brand/Illustrations'

function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { el.classList.add('visible'); obs.unobserve(el) } },
      { threshold: 0.15 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return ref
}

function RevealSection({ children, className = '', style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const ref = useReveal()
  return <div ref={ref} className={`reveal ${className}`} style={style}>{children}</div>
}

const FEATURES = [
  { icon: 'live', i18n: 'feature1' },
  { icon: 'reels', i18n: 'feature2' },
  { icon: 'tests', i18n: 'feature3' },
  { icon: 'marketplace', i18n: 'feature4' },
  { icon: 'clubs', i18n: 'feature5' },
  { icon: 'courses', i18n: 'feature6' },
]

const STATS = [
  { value: '10K+', key: 'statStudents' },
  { value: '200+', key: 'statSchools' },
  { value: '500+', key: 'statCourses' },
  { value: '5K+', key: 'statReels' },
]

const FOOTER_LINKS = [
  { key: 'footerAbout', href: '#' },
  { key: 'footerPrivacy', href: '#' },
  { key: 'footerTerms', href: '#' },
  { key: 'footerContact', href: '#' },
]

export function LandingPage() {
  const { t } = useTranslation()

  return (
    <div className="app landing-shell">
      {/* Topbar */}
      <header className="topbar" style={{ justifyContent: 'space-between' }}>
        <Brand compact />
        <div className="topbar-actions">
          <ThemeToggle />
          <Link to="/auth?mode=signin" className="btn btn-sm btn-ghost">{t('landing.signIn')}</Link>
          <Link to="/auth?mode=signup" className="btn btn-sm btn-gold">{t('landing.getStarted')}</Link>
        </div>
      </header>

      <main className="app-main no-nav">
        {/* ─── Hero ──────────────────────────────────────────────── */}
        <section className="landing-hero adinkra-bg" style={{
          background: 'linear-gradient(160deg, var(--primary) 0%, #2A5A8F 50%, #3A7BC0 100%)',
          color: '#fff', padding: 'clamp(40px, 8vw, 80px) 24px',
          position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.06 }}>
            <Dwennimmen size={120} />
          </div>
          {/* Desktop: side-by-side hero */}
          <div className="landing-hero-content" style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ textAlign: 'left' }}>
              <span style={{
                display: 'inline-block', background: 'rgba(212,168,67,0.2)', backdropFilter: 'blur(8px)',
                color: '#E8C36A', fontSize: '0.6875rem', fontWeight: 700, padding: '5px 14px',
                borderRadius: 999, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16,
              }}>
                Made for Ghana 🇬🇭
              </span>
              <h1 className="display-xl" style={{ color: '#fff', marginBottom: 12 }}>
                {t('landing.heroTitle')}
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 'clamp(0.9375rem, 2.5vw, 1.0625rem)', lineHeight: 1.6, maxWidth: 480, marginBottom: 28 }}>
                {t('landing.heroSubtitle')}
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Link to="/auth?mode=signup" className="btn btn-lg" style={{
                  background: 'var(--accent)', color: '#4A3200', fontWeight: 700,
                  boxShadow: '0 4px 16px rgba(212,168,67,0.4)',
                }}>{t('landing.getStarted')}</Link>
                <Link to="/auth?mode=signin" className="btn btn-lg" style={{
                  background: 'rgba(255,255,255,0.12)', color: '#fff', backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255,255,255,0.2)',
                }}>{t('landing.signIn')}</Link>
              </div>
            </div>
            <div className="animate-float" style={{ display: 'flex', justifyContent: 'center' }}>
              <HeroIllustration style={{ width: '100%', maxWidth: 440, height: 'auto' }} />
            </div>
          </div>
          {/* Decorative gradient orbs */}
          <div style={{ position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: '50%', background: 'rgba(212,168,67,0.15)', filter: 'blur(40px)' }} />
          <div style={{ position: 'absolute', left: -40, bottom: -60, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', filter: 'blur(30px)' }} />
        </section>

        {/* ─── How It Works ──────────────────────────────────────── */}
        <section style={{ padding: 'clamp(32px, 6vw, 56px) 16px' }}>
          <RevealSection style={{ textAlign: 'center', marginBottom: 32 }}>
            <h2 className="display-md">{t('landing.howItWorks')}</h2>
            <p className="subheading" style={{ marginTop: 4 }}>Three steps to start learning</p>
          </RevealSection>
          <div className="landing-steps stagger">
            {[
              { n: 1 as const, title: t('landing.step1Title'), desc: t('landing.step1Desc') },
              { n: 2 as const, title: t('landing.step2Title'), desc: t('landing.step2Desc') },
              { n: 3 as const, title: t('landing.step3Title'), desc: t('landing.step3Desc') },
            ].map((s) => (
              <RevealSection key={s.n}>
                <div className="card animate-slide-up" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '28px 20px', gap: 12 }}>
                  <StepIllustration step={s.n} style={{ width: '100%', maxWidth: 180, height: 'auto' }} />
                  <span style={{
                    width: 36, height: 36, borderRadius: '50%', background: 'var(--primary)',
                    color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700,
                    fontSize: 15, fontFamily: 'var(--font-display)',
                  }}>{s.n}</span>
                  <div className="card-title" style={{ fontSize: '1rem' }}>{s.title}</div>
                  <div className="card-sub" style={{ lineHeight: 1.5 }}>{s.desc}</div>
                </div>
              </RevealSection>
            ))}
          </div>
        </section>

        {/* ─── Features Grid ─────────────────────────────────────── */}
        <section style={{ padding: 'clamp(32px, 6vw, 56px) 16px', background: 'var(--surface-2)' }}>
          <RevealSection style={{ textAlign: 'center', marginBottom: 32 }}>
            <h2 className="display-md">{t('landing.featuresTitle')}</h2>
            <p className="subheading" style={{ marginTop: 4 }}>{t('landing.featuresSubtitle')}</p>
          </RevealSection>
          <div className="grid-3" style={{ maxWidth: 1000, margin: '0 auto' }}>
            {FEATURES.map((f) => (
              <RevealSection key={f.icon}>
                <div className="card animate-slide-up" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 'var(--r)', flexShrink: 0,
                    background: 'var(--primary-light)', color: 'var(--primary)',
                    display: 'grid', placeItems: 'center',
                  }}>
                    <FeatureIcon icon={f.icon} />
                  </div>
                  <div>
                    <div className="card-title">{t(`landing.${f.i18n}Title`)}</div>
                    <div className="card-sub" style={{ marginTop: 4, lineHeight: 1.5 }}>{t(`landing.${f.i18n}Desc`)}</div>
                  </div>
                </div>
              </RevealSection>
            ))}
          </div>
        </section>

        {/* ─── Stats Bar ─────────────────────────────────────────── */}
        <RevealSection>
          <section style={{ padding: 'clamp(32px, 6vw, 48px) 16px' }}>
            <h2 className="display-md text-center" style={{ marginBottom: 24 }}>{t('landing.statsTitle')}</h2>
            <div className="stat-grid" style={{ maxWidth: 800, margin: '0 auto' }}>
              {STATS.map((s) => (
                <div key={s.key} className="card text-center" style={{ padding: 24 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700, color: 'var(--primary)' }}>{s.value}</div>
                  <div className="subheading" style={{ marginTop: 4 }}>{t(`landing.${s.key}`)}</div>
                </div>
              ))}
            </div>
          </section>
        </RevealSection>

        {/* ─── CTA Section ───────────────────────────────────────── */}
        <RevealSection>
          <section className="adinkra-bg" style={{
            background: 'linear-gradient(160deg, var(--primary) 0%, #2A5A8F 100%)',
            padding: 'clamp(40px, 8vw, 64px) 24px', textAlign: 'center', color: '#fff',
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ position: 'relative', zIndex: 1, maxWidth: 560, margin: '0 auto' }}>
              <Dwennimmen size={56} style={{ color: 'rgba(255,255,255,0.3)', marginBottom: 20 }} />
              <h2 className="display-md" style={{ color: '#fff' }}>{t('landing.ctaTitle')}</h2>
              <p style={{ color: 'rgba(255,255,255,0.8)', margin: '8px 0 24px', fontSize: '0.9375rem' }}>
                {t('landing.ctaSubtitle')}
              </p>
              <Link to="/auth?mode=signup" className="btn btn-lg" style={{
                background: 'var(--accent)', color: '#4A3200', fontWeight: 700,
                boxShadow: '0 4px 16px rgba(212,168,67,0.4)',
              }}>{t('landing.ctaButton')}</Link>
            </div>
          </section>
        </RevealSection>

        {/* ─── Footer ────────────────────────────────────────────── */}
        <footer style={{ padding: '32px 16px 40px', borderTop: '1px solid var(--border)' }}>
          <div className="landing-footer">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
              <Brand compact />
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                {FOOTER_LINKS.map((l) => (
                  <span key={l.key} className="small" style={{ color: 'var(--text-3)', cursor: 'pointer' }}>{t(`landing.${l.key}`)}</span>
                ))}
              </div>
            </div>
            <div className="caption" style={{ textAlign: 'center' }}>© 2026 Skuul. Built in Ghana 🇬🇭</div>
          </div>
        </footer>
      </main>
    </div>
  )
}
