import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useApiData } from '../../lib/useData'
import { useAppStore, api } from '../../context/store'
import { Avatar, Card, Icon, toast } from '../../components/ui'

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'twi', label: 'Twi' },
  { code: 'ga', label: 'Ga' },
  { code: 'ewe', label: 'Eʋegbe' },
] as const

export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)
  const navigate = useNavigate()
  const { data: balance } = useApiData(() => api.getBalance(user?.id ?? ''), [user?.id])
  const { data: enrolled } = useApiData(() => api.listMyEnrollments(user?.id ?? ''), [user?.id])

  if (!user) return null

  const setLang = (l: string) => i18n.changeLanguage(l)

  const handleLogout = async () => {
    try { await api.logout() } catch { /* ok */ }
    setUser(null as any)
    navigate('/auth')
  }

  return (
    <div className="page animate-fade-in">
      <div className="profile-grid">
        {/* Left column — profile info */}
        <div>
          {/* Profile header */}
          <Card style={{
            background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
            color: '#fff', border: 'none', marginBottom: 12,
          }}>
            <div className="row" style={{ gap: 16, alignItems: 'center' }}>
              <Avatar name={user.displayName} size={64} />
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{user.displayName}</h2>
                <div style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.8)' }}>{user.schoolName ?? 'Independent skuuldent'} · {user.educationLevel}</div>
                <div className="meta" style={{ marginTop: 8 }}>
                  {user.teacherVerificationTier !== 'none' && <span className="badge badge-gold">Teacher ({user.teacherVerificationTier})</span>}
                  {user.subscribed && <span className="badge badge-gold">Skuul Plus</span>}
                  {user.guardianConsentStatus === 'granted' && <span className="badge badge-success">Guardian linked</span>}
                </div>
              </div>
            </div>
          </Card>

          {/* Wallet */}
          <Card style={{ marginBottom: 12 }}>
            <div className="row between">
              <div>
                <div className="small" style={{ color: 'var(--text-3)' }}>{t('payments.balance', 'Wallet balance')}</div>
                <div style={{ fontSize: '1.375rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>GH₵{(balance ?? 0).toFixed(2)}</div>
                <div className="small" style={{ color: 'var(--text-3)' }}>Payout limit: GH₵{user.payoutBalanceLimitCedis}</div>
              </div>
              <Link to="/payments" className="btn btn-primary btn-sm">{t('payments.balance', 'Wallet')}</Link>
            </div>
          </Card>

          {/* Enrolled */}
          <Card style={{ marginBottom: 12 }}>
            <div className="row between">
              <div>
                <div className="small" style={{ color: 'var(--text-3)' }}>{t('courses.myCourses', 'Enrolled classrooms')}</div>
                <div style={{ fontSize: '1.125rem', fontWeight: 700, fontFamily: 'var(--font-display)' }}>{enrolled?.length ?? 0}</div>
              </div>
              <Link to="/courses" className="btn btn-secondary btn-sm">My learning</Link>
            </div>
          </Card>
        </div>

        {/* Right column — account settings */}
        <div className="profile-settings">
          {/* Account menu */}
          <div className="section-title">Account</div>
          <Card style={{ padding: 0, marginBottom: 12 }}>
            {[
              { to: '/guardian', icon: 'guardian' as const, label: t('nav.guardian') },
              { to: '/payments', icon: 'money' as const, label: 'Payments & wallet' },
              { to: '/teach', icon: 'star' as const, label: t('teach.title') },
              { to: '/admin', icon: 'shield' as const, label: 'Admin console' },
              { to: '/notifications', icon: 'notifications' as const, label: t('nav.notifications') },
            ].map((row) => (
              <Link key={row.to} to={row.to} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderTop: '1px solid var(--border)' }}>
                  <span style={{ color: 'var(--text-3)', display: 'grid', placeItems: 'center' }}><Icon name={row.icon} size={18} /></span>
                  <span className="grow" style={{ fontWeight: 500 }}>{row.label}</span>
                  <Icon name="chevron" size={16} className="faint" />
                </div>
              </Link>
            ))}
          </Card>

          {/* Language */}
          <div className="section-title">{t('common.language')}</div>
          <div className="wrap row" style={{ gap: 8, marginBottom: 12 }}>
            {LANGS.map((l) => (
              <button
                key={l.code}
                className={`badge ${i18n.language === l.code ? 'badge-info' : 'badge-neutral'}`}
                style={{ border: 'none', fontSize: '0.8125rem', cursor: 'pointer' }}
                onClick={() => setLang(l.code)}
              >
                {l.label}
              </button>
            ))}
          </div>

          {/* Sign out */}
          <button
            className="btn btn-danger btn-full"
            style={{ marginTop: 8 }}
            onClick={handleLogout}
          >
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      </div>

      {/* Desktop two-column override */}
      <style>{`
        @media (min-width: 900px) {
          .profile-grid { display: grid; grid-template-columns: 1fr 380px; gap: 28px; align-items: start; }
          .profile-settings { position: sticky; top: 84px; }
        }
      `}</style>
    </div>
  )
}
