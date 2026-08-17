import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Select, toast, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'

export function PaymentsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)

  const { data: balance, refresh: refBalance } = useApiData(() => api.getBalance(user?.id ?? ''), [user?.id])
  const { data: ledger, refresh: refLedger } = useApiData(() => api.listLedger(user?.id), [user?.id])
  const { data: subs, refresh: refSub } = useApiData(() => api.listSubscriptions(user?.id ?? ''), [user?.id])
  const { data: payouts } = useApiData(() => api.listPayoutRequests(), [])

  const sub = (subs ?? [])[0]

  const [amount, setAmount] = useState('')
  const [momoNumber, setMomoNumber] = useState(user?.phone ?? '')
  const [momoProvider, setMomoProvider] = useState<'mtn_momo' | 'vodafone_cash' | 'airteltigo_money'>('mtn_momo')
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly')
  const [busy, setBusy] = useState(false)

  if (!user) return <Spinner />

  async function requestPayout() {
    if (!user) return
    const amt = Number(amount)
    if (!amt || amt <= 0) return toast(t('payments.enterAmount'), 'error')
    if (amt > (balance ?? 0)) return toast(t('payments.insufficientBalance'), 'error')
    setBusy(true)
    const res = await api.requestPayout(user.id, amt, momoNumber, momoProvider)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('payments.payoutRequested'), 'success')
    setAmount(''); refBalance(); refLedger()
  }

  async function toggleSubscribe() {
    if (!user) return
    setBusy(true)
    if (sub) {
      const res = await api.cancelSubscription(user.id)
      setBusy(false)
      if (!res.ok) return toast(res.error ?? 'Failed', 'error')
      toast(t('payments.subscriptionCancelled'), 'success')
      refSub(); refLedger()
      return
    }

    const payMethod = period === 'monthly' ? 'card' : momoProvider
    const res = await api.subscribe(user.id, period, payMethod)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')

    const data = res.data as any
    if (data?.authorizationUrl) {
      window.location.href = data.authorizationUrl
      return
    }

    toast(t('payments.welcomeSkuulPlus'), 'success')
    refSub(); refLedger()
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="section-title" style={{ color: '#fff', marginBottom: 6 }}>
          <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>
            <Icon name="money" size={20} />
          </span>
          {t('nav.payments')}
        </div>
        <p style={{ fontFamily: 'var(--font-display)', fontSize: '0.8125rem', opacity: 0.85, margin: 0 }}>
          {t('payments.balance')} · {t('payments.payoutsSection')}
        </p>
        <div className="stat-grid" style={{ marginTop: 14 }}>
          <div className="stat-tile" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
            <div className="num">GH₵{(balance ?? 0).toFixed(2)}</div>
            <div className="lbl">{t('payments.balance')}</div>
          </div>
          <div className="stat-tile" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff' }}>
            <div className="num">GH₵{user.payoutBalanceLimitCedis}</div>
            <div className="lbl">{t('payments.payoutLimit')}</div>
          </div>
        </div>
      </div>

      <div className="section-title">{t('payments.requestPayout')}</div>
      <Card style={{ marginBottom: 14 }}>
        <div className="row" style={{ gap: 8 }}>
          <Input label={t('payments.amountLabel')} type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t('payments.amountPlaceholder')} />
        </div>
        <Select label={t('payments.momoProvider')} value={momoProvider} onChange={(e) => setMomoProvider(e.target.value as typeof momoProvider)}>
          <option value="mtn_momo">{t('payments.mtnMomo')}</option>
          <option value="vodafone_cash">{t('payments.telecelCash')}</option>
          <option value="airteltigo_money">{t('payments.atMoney')}</option>
        </Select>
        <Input label={t('payments.momoNumber')} value={momoNumber} onChange={(e) => setMomoNumber(e.target.value)} />
        <Button variant="primary" full size="md" onClick={requestPayout} disabled={busy}>{t('payments.requestPayoutBtn')}</Button>
      </Card>

      <div className="section-title">{t('payments.skuulPlus')}</div>
      <Card style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <div className="section-title" style={{ margin: 0 }}>{t('payments.skuulPlus')}</div>
            <div className="small muted">{sub ? `Active · ${sub.period ?? 'monthly'}` : t('payments.skuulPlusDesc')}</div>
          </div>
          {!sub && (
            <div className="wrap row" style={{ gap: 6 }}>
              {(['monthly', 'yearly'] as const).map((p) => (
                <button key={p} className={`badge ${period === p ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setPeriod(p)}>{p}</button>
              ))}
            </div>
          )}
        </div>
        {!sub && (
          <Select label={t('payments.payWith')} value={momoProvider} onChange={(e) => setMomoProvider(e.target.value as typeof momoProvider)}>
            <option value="card">{t('payments.card')}</option>
            <option value="mtn_momo">{t('payments.mtnMomo')}</option>
            <option value="vodafone_cash">{t('payments.telecelCash')}</option>
            <option value="airteltigo_money">{t('payments.atMoney')}</option>
          </Select>
        )}
        <Button variant={sub ? 'secondary' : 'success'} full size="md" onClick={toggleSubscribe} disabled={busy} style={{ marginTop: 10 }}>
          {sub ? t('payments.cancelSubscription') : `${t('payments.subscribe')} · ${period === 'monthly' ? 'GH₵15/mo' : 'GH₵150/yr'}`}
        </Button>
      </Card>

      <div className="section-title">{t('payments.ledger')}</div>
      {ledger && ledger.length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>{t('payments.noTransactions')}</Card>}
      {ledger?.map((l) => (
        <Card key={l.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{l.type.replace(/_/g, ' ')}</div>
            <div className="card-sub">{l.note ?? ''} · {new Date(l.createdAt).toLocaleDateString()}</div>
          </div>
          <strong style={{ color: l.amountCedis < 0 ? 'var(--danger)' : 'var(--green)' }}>
            {l.amountCedis < 0 ? '' : '+'}GH₵{l.amountCedis.toFixed(2)}
          </strong>
        </Card>
      ))}

      <div className="section-title">{t('payments.payoutsSection')}</div>
      {payouts && payouts.length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>{t('payments.noPayouts')}</Card>}
      {payouts?.map((p) => (
        <Card key={p.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">GH₵{p.amountCedis} → {p.momoProvider}</div>
            <div className="card-sub">{new Date(p.createdAt).toLocaleDateString()}</div>
          </div>
          <span className={`badge ${p.status === 'paid' ? 'badge-success' : p.status === 'pending' ? 'badge-warn' : 'badge-danger'}`}>{p.status}</span>
        </Card>
      ))}
    </div>
  )
}
