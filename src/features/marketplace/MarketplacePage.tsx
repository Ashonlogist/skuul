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
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.marketplace')}</h2>
        <Link to="/marketplace/library" className="btn btn-secondary btn-sm"><Icon name="book" size={16} /> {t('marketplace.library')}</Link>
      </div>

      <SegmentedControl
        options={[{ value: 'textbook', label: 'Textbooks' }, { value: 'merch', label: 'School merch' }]}
        value={kind}
        onChange={setKind}
      />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {items && items.length === 0 && <EmptyState icon="marketplace" title="Nothing here yet" body="Textbooks and school merch will appear in this store." />}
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
                  {owned.has(item.id) && <span className="badge badge-success">✓ owned</span>}
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
