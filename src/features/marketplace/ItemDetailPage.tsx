import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Select, Spinner, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { getPaymentsProvider, type MomoProvider } from '../../lib/payments'

export function ItemDetailPage({ library = false }: { library?: boolean }) {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)

  const { data: item, loading } = useApiData(() => (id ? api.getItem(id) : Promise.resolve({ ok: true, data: undefined })), [id])
  const { data: ownedItems } = useApiData(() => api.listMarketplace({}), [])

  const [method, setMethod] = useState<MomoProvider | 'card'>('mtn_momo')
  const [momoNumber, setMomoNumber] = useState('')
  const [busy, setBusy] = useState(false)

  if (library) {
    return (
      <div className="page animate-fade-in">
        <div style={{ background: 'linear-gradient(135deg, var(--green-700), var(--green-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
            <h2 className="page-title" style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{t('marketplace.library')}</h2>
          </div>
        </div>
        {ownedItems?.filter((i) => i.kind === 'textbook').map((i) => (
          <Card key={i.id} className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}><Icon name="book" size={18} /></span>
            <div className="card-body">
              <div className="card-title">{i.title}</div>
              {i.fileUrl && <a href={i.fileUrl} target="_blank" rel="noreferrer" className="small" style={{ color: 'var(--blue-800)' }}>{t('marketplace.openPdf')}</a>}
            </div>
          </Card>
        ))}
      </div>
    )
  }

  if (loading) return <Spinner />
  if (!item) return <div className="page animate-fade-in">{t('marketplace.notFound')}</div>

  async function buy() {
    if (!user || !item) return
    setBusy(true)
    const provider = getPaymentsProvider()
    const init = await provider.initPayment({ method, amountCedis: item.priceCedis, currency: 'GHS', email: user.email, momoNumber: momoNumber || undefined, metadata: { item: item.id, kind: item.kind } })
    if (!init.ok) { setBusy(false); return toast(t('marketplace.paymentInitFailed'), 'error') }
    if (init.requiresVerification && method !== 'card') {
      toast(t('marketplace.paymentConfirmPrompt', { amount: item.priceCedis }), 'info')
    }
    const paid = await provider.verifyPayment(init.providerRef)
    if (!paid.ok || !paid.paid) { setBusy(false); return toast(t('marketplace.paymentNotConfirmed'), 'error') }
    const res = await api.purchase(user.id, item.id, method)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('marketplace.purchaseComplete'), 'success')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--green-700), var(--green-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
          <h2 className="page-title" style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{item.title}</h2>
        </div>
      </div>

      {item.coverUrl ? (
        <img src={item.coverUrl} alt="" style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 14, marginBottom: 12 }} />
      ) : (
        <div style={{ width: '100%', height: 200, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'var(--green-soft)', color: 'var(--green)', marginBottom: 12 }}>
          <Icon name="marketplace" size={48} />
        </div>
      )}

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <h2 style={{ fontSize: 19, margin: 0 }}>{item.title}</h2>
          <span className="badge badge-gold">GH₵{item.priceCedis}</span>
        </div>
        <div className="meta" style={{ marginTop: 6 }}>{item.kind} · {t('marketplace.soldBy')} {item.sellerKind}</div>
        <p style={{ margin: '10px 0 0' }}>{item.description}</p>
      </Card>

      <Card>
        <div className="section-title" style={{ marginTop: 0 }}>{t('marketplace.checkout')}</div>
        <Select label={t('marketplace.payWith')} value={method} onChange={(e) => setMethod(e.target.value as MomoProvider | 'card')}>
          <option value="mtn_momo">{t('marketplace.mtnMomo')}</option>
          <option value="vodafone_cash">{t('marketplace.telecelCash')}</option>
          <option value="airteltigo_money">{t('marketplace.atMoney')}</option>
          <option value="card">{t('marketplace.card')}</option>
        </Select>
        {method !== 'card' && (
          <Input label={t('marketplace.momoNumber')} placeholder={t('marketplace.momoPlaceholder')} value={momoNumber} onChange={(e) => setMomoNumber(e.target.value)} required />
        )}
        <Button variant="success" full size="lg" onClick={buy} disabled={busy || (method !== 'card' && !momoNumber)} style={{ marginTop: 8 }}>
          {busy ? t('common.loading') : `Pay GH₵${item.priceCedis}`}
        </Button>
        <p className="small muted" style={{ margin: '10px 0 0' }}>{t('marketplace.demoNotice')}</p>
      </Card>
    </div>
  )
}
