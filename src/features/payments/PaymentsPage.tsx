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
    if (!amt || amt <= 0) return toast('Enter an amount', 'error')
    if (amt > (balance ?? 0)) return toast('Insufficient balance', 'error')
    setBusy(true)
    const res = await api.requestPayout(user.id, amt, momoNumber, momoProvider)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast('Payout requested — admin review pending', 'success')
    setAmount(''); refBalance(); refLedger()
  }

  async function toggleSubscribe() {
    if (!user) return
    setBusy(true)
    const res = sub
      ? await api.cancelSubscription(user.id)
      : await api.subscribe(user.id, period, 'mtn_momo')
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(sub ? 'Subscription cancelled' : 'Welcome to Skuul Plus!', 'success')
    refSub(); refLedger()
  }

  return (
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.payments')}</h2>

      <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', marginBottom: 12 }}>
        <div className="small" style={{ opacity: 0.85 }}>Wallet balance</div>
        <div style={{ fontSize: 32, fontWeight: 800 }}>GH₵{(balance ?? 0).toFixed(2)}</div>
        <div className="small" style={{ opacity: 0.85 }}>Payout limit GH₵{user.payoutBalanceLimitCedis} · tier {user.teacherVerificationTier}</div>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="section-title" style={{ marginTop: 0 }}>Request payout (creators)</div>
        <div className="row" style={{ gap: 8 }}>
          <Input label="Amount (GH₵)" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="min 20" />
        </div>
        <Select label="MoMo provider" value={momoProvider} onChange={(e) => setMomoProvider(e.target.value as typeof momoProvider)}>
          <option value="mtn_momo">MTN Mobile Money</option>
          <option value="vodafone_cash">Telecel Cash</option>
          <option value="airteltigo_money">AT Money</option>
        </Select>
        <Input label="MoMo number" value={momoNumber} onChange={(e) => setMomoNumber(e.target.value)} />
        <Button variant="primary" full size="md" onClick={requestPayout} disabled={busy}>Request payout</Button>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="section-title" style={{ margin: 0 }}>Skuul Plus</div>
            <div className="small muted">{sub ? `Active · ${sub.period ?? 'monthly'}` : 'Learn premium courses, ad-free reels and offline notes.'}</div>
          </div>
          {!sub && (
            <div className="wrap row" style={{ gap: 6 }}>
              {(['monthly', 'yearly'] as const).map((p) => (
                <button key={p} className={`badge ${period === p ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setPeriod(p)}>{p}</button>
              ))}
            </div>
          )}
        </div>
        <Button variant={sub ? 'secondary' : 'success'} full size="md" onClick={toggleSubscribe} disabled={busy} style={{ marginTop: 10 }}>
          {sub ? 'Cancel subscription' : `Subscribe · ${period === 'monthly' ? 'GH₵15/mo' : 'GH₵150/yr'}`}
        </Button>
      </Card>

      <div className="section-title">Ledger</div>
      {ledger && ledger.length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>No transactions yet.</Card>}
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

      <div className="section-title">Payouts</div>
      {payouts && payouts.length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>No payout requests yet.</Card>}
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
