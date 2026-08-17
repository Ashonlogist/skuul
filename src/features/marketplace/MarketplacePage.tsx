import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'

export function MarketplacePage() {
  const { t } = useTranslation()
  const [kind, setKind] = useState<'textbook' | 'merch'>('textbook')
  const { data: items, loading } = useApiData(() => api.listMarketplace({ kind }), [kind])
  const { data: ledger } = useApiData(() => api.listLedger(), [])

  const owned = useMemo(
    () => new Set((ledger ?? []).filter((e) => e.type === 'purchase' && e.referenceId).map((e) => e.referenceId!) as string[]),
    [ledger],
  )

  return (
    <div className="page animate-fade-in">
      <div
        className="hero-card"
        style={{
          background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
          color: '#fff',
          borderRadius: 'var(--r-lg)',
          padding: 20,
          marginBottom: 14,
        }}
      >
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="section-title" style={{ color: '#fff', marginBottom: 6 }}>
              <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>
                <Icon name="marketplace" size={20} />
              </span>
              {t('nav.marketplace')}
            </div>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '0.8125rem', opacity: 0.85, margin: 0 }}>
              {t('marketplace.textbooks')} · {t('marketplace.merch')}
            </p>
          </div>
          <Link to="/marketplace/library" className="btn btn-secondary btn-sm" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }}>
            <Icon name="book" size={16} /> {t('marketplace.library')}
          </Link>
        </div>

        <div className="stat-grid" style={{ marginTop: 14 }}>
          <div className="stat-tile" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
            <div className="num">{items?.length ?? (loading ? '—' : 0)}</div>
            <div className="lbl">{t('marketplace.textbooks')}</div>
          </div>
          <div className="stat-tile" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
            <div className="num">{owned.size}</div>
            <div className="lbl">{t('marketplace.purchased')}</div>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <SegmentedControl
          options={[
            { value: 'textbook', label: t('marketplace.textbooks') },
            { value: 'merch', label: t('marketplace.merch') },
          ]}
          value={kind}
          onChange={setKind}
        />
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {items && items.length === 0 && (
        <EmptyState icon="marketplace" title={t('marketplace.emptyTitle')} body={t('marketplace.emptyBody')} />
      )}
      <div className="grid-cards">
        {items?.map((item) => (
          <Link key={item.id} to={`/marketplace/item/${item.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-tappable" style={{ marginBottom: 12 }}>
              {item.coverUrl ? (
                <img src={item.coverUrl} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 12 }} />
              ) : (
                <div style={{ width: '100%', height: 140, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--green-soft)', color: 'var(--green)' }}>
                  <Icon name="marketplace" size={36} />
                </div>
              )}
              <div style={{ marginTop: 8 }}>
                <div className="card-title" style={{ fontSize: 15 }}>{item.title}</div>
                <div className="meta" style={{ marginTop: 6 }}>
                  <span className="badge badge-gold">GH₵{item.priceCedis}</span>
                  {owned.has(item.id) && <span className="badge badge-success">✓ {t('marketplace.purchased')}</span>}
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
