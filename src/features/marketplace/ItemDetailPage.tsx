import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Select, Spinner, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { getPaymentsProvider, type MomoProvider } from '../../lib/payments'

export function ItemDetailPage({ library = false }: { library?: boolean }) {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)

  const { data: item, loading } = useApiData(() => (id ? api.getItem(id) : Promise.resolve({ ok: true, data: undefined })), [id])
  const { data: ownedItems } = useApiData(() => api.listMarketplace({}), [])

  const [method, setMethod] = useState<MomoProvider | 'card'>('mtn_momo')
  const [momoNumber, setMomoNumber] = useState('')
  const [busy, setBusy] = useState(false)

  if (library) {
    return (
      <div className="page">
        <div className="row" style={{ marginBottom: 12 }}>
          <Link to="/marketplace" className="icon-btn"><Icon name="back" size={20} /></Link>
          <h2 className="page-title" style={{ fontSize: 18 }}>{t('marketplace.library')}</h2>
        </div>
        {ownedItems?.filter((i) => i.kind === 'textbook').map((i) => (
          <Card key={i.id} className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}><Icon name="book" size={18} /></span>
            <div className="card-body">
              <div className="card-title">{i.title}</div>
              {i.fileUrl && <a href={i.fileUrl} target="_blank" rel="noreferrer" className="small" style={{ color: 'var(--blue-800)' }}>Open PDF →</a>}
            </div>
          </Card>
        ))}
      </div>
    )
  }

  if (loading) return <Spinner />
  if (!item) return <div className="page">Item not found</div>

  async function buy() {
    if (!user || !item) return
    setBusy(true)
    const provider = getPaymentsProvider()
    const init = await provider.initPayment({ method, amountCedis: item.priceCedis, currency: 'GHS', email: user.email, momoNumber: momoNumber || undefined, metadata: { item: item.id, kind: item.kind } })
    if (!init.ok) { setBusy(false); return toast('Payment init failed', 'error') }
    if (init.requiresVerification && method !== 'card') {
      toast(`Confirm the prompt on your phone to pay GH₵${item.priceCedis} (demo: auto-confirms)`, 'info')
    }
    const paid = await provider.verifyPayment(init.providerRef)
    if (!paid.ok || !paid.paid) { setBusy(false); return toast('Payment not confirmed', 'error') }
    const res = await api.purchase(user.id, item.id, method)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast('Purchase complete — check your library', 'success')
  }

  return (
    <div className="page">
      <Link to="/marketplace" className="icon-btn" style={{ marginBottom: 10 }}><Icon name="back" size={20} /></Link>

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
        <div className="meta" style={{ marginTop: 6 }}>{item.kind} · sold by {item.sellerKind}</div>
        <p style={{ margin: '10px 0 0' }}>{item.description}</p>
      </Card>

      <Card>
        <div className="section-title" style={{ marginTop: 0 }}>Checkout</div>
        <Select label="Pay with" value={method} onChange={(e) => setMethod(e.target.value as MomoProvider | 'card')}>
          <option value="mtn_momo">MTN Mobile Money</option>
          <option value="vodafone_cash">Telecel Cash</option>
          <option value="airteltigo_money">AT Money</option>
          <option value="card">Card</option>
        </Select>
        {method !== 'card' && (
          <Input label="MoMo number" placeholder="055XXXXXXX" value={momoNumber} onChange={(e) => setMomoNumber(e.target.value)} required />
        )}
        <Button variant="success" full size="lg" onClick={buy} disabled={busy || (method !== 'card' && !momoNumber)} style={{ marginTop: 8 }}>
          {busy ? t('common.loading') : `Pay GH₵${item.priceCedis}`}
        </Button>
        <p className="small muted" style={{ margin: '10px 0 0' }}>Demo mode: the mock gateway auto-confirms after a short delay.</p>
      </Card>
    </div>
  )
}
