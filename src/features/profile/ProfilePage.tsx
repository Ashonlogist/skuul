import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, Icon } from '../../components/ui'
import { api } from '../../lib/useData'

const LANGS = ['en', 'twi', 'ga', 'ewe'] as const

export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const user = useAppStore((s) => s.user)
  const { data: balance } = useApiData(() => api.getBalance(user?.id ?? ''), [user?.id])
  const { data: enrolled } = useApiData(() => api.listMyEnrollments(user?.id ?? ''), [user?.id])

  if (!user) return null

  const setLang = (l: string) => i18n.changeLanguage(l)

  return (
    <div className="page">
      <Card style={{ background: 'linear-gradient(150deg, var(--blue-900), var(--blue-600))', color: '#fff', border: 'none', marginBottom: 12 }}>
        <div className="row" style={{ gap: 12, alignItems: 'center' }}>
          <Avatar name={user.displayName} size={56} />
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>{user.displayName}</h2>
            <div className="small" style={{ opacity: 0.85 }}>{user.schoolName ?? 'Independent skuuldent'} · {user.educationLevel}</div>
          </div>
        </div>
        <div className="meta" style={{ marginTop: 12 }}>
          {user.teacherVerificationTier !== 'none' && <span className="badge badge-gold">Teacher ({user.teacherVerificationTier})</span>}
          {user.subscribed && <span className="badge badge-gold">Skuul Plus</span>}
          {user.guardianConsentStatus === 'granted' && <span className="badge badge-success">Guardian linked</span>}
        </div>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="small faint">Wallet balance</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>GH₵{(balance ?? 0).toFixed(2)}</div>
            <div className="small faint">Payout limit: GH₵{user.payoutBalanceLimitCedis}</div>
          </div>
          <Link to="/payments" className="btn btn-primary btn-sm">Wallet</Link>
        </div>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="small faint">Enrolled classrooms</div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{enrolled?.length ?? 0}</div>
          </div>
          <Link to="/courses" className="btn btn-secondary btn-sm">My learning</Link>
        </div>
      </Card>

      <div className="section-title">Account</div>
      <Card style={{ padding: 0, marginBottom: 12 }}>
        {[
          { to: '/profile/guardian', icon: 'guardian' as const, label: t('nav.guardian') },
          { to: '/profile/payments', icon: 'money' as const, label: 'Payments & wallet' },
          { to: '/teach', icon: 'star' as const, label: t('teacher.title') },
          { to: '/admin', icon: 'shield' as const, label: 'Admin console' },
          { to: '/notifications', icon: 'notifications' as const, label: t('nav.notifications') },
        ].map((row) => (
          <Link key={row.to} to={row.to} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="row menu-row" style={{ padding: '14px 16px', borderTop: '1px solid var(--line)' }}>
              <Icon name={row.icon} size={18} className="faint" />
              <span className="grow" style={{ marginLeft: 12 }}>{row.label}</span>
              <Icon name="chevron" size={16} className="faint" />
            </div>
          </Link>
        ))}
      </Card>

      <div className="section-title">{t('common.language')}</div>
      <div className="wrap row" style={{ gap: 8, marginBottom: 20 }}>
        {LANGS.map((l) => (
          <button
            key={l}
            className={`badge ${i18n.language === l ? 'badge-info' : 'badge-neutral'}`}
            style={{ border: 'none', fontSize: 13 }}
            onClick={() => setLang(l)}
          >
            {l === 'en' ? 'English' : l.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  )
}
