import { useState } from 'react'
import { BarChart3, CreditCard, DollarSign, Wallet } from 'lucide-react'
import { api } from '../lib/api'
import type { CreatorScore, LedgerEntry, Payout } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useApiList } from '../hooks/useApiList'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui'
import { formatDate, formatGHS } from '../lib/utils'

export function CreatorStudioPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [payoutOpen, setPayoutOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ amount_cedis: '', momo_provider: 'MTN MoMo', momo_number: '' })

  const scores = useApiList<CreatorScore>('creator_scores', user ? { userId: user.id, limit: 50 } : undefined, Boolean(user))
  const ledger = useApiList<LedgerEntry>('ledger_entries', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))
  const payouts = useApiList<Payout>('payouts', user ? { userId: user.id, limit: 50 } : undefined, Boolean(user))

  const latestScore = scores.data[0] ?? null

  const handlePayout = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.create<Payout>('payouts', {
      user_id: user.id,
      amount_cedis: Number(form.amount_cedis),
      momo_number: form.momo_number.trim(),
      momo_provider: form.momo_provider,
      status: 'pending',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not request payout.')
    success('Payout request submitted!')
    setPayoutOpen(false)
    setForm({ amount_cedis: '', momo_provider: 'MTN MoMo', momo_number: '' })
    payouts.refresh()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Creator Economy"
        title="Creator Studio"
        description="Track your creator score, ledger balance, and Mobile Money payout requests."
        actions={
          <Button variant="gold" onClick={() => setPayoutOpen(true)} disabled={!user}>
            <Wallet className="w-4 h-4" /> Request payout
          </Button>
        }
      />

      {!user ? (
        <EmptyState icon={Wallet} title="Sign in to access Creator Studio" description="View your live earnings, creator score, and payout history." />
      ) : scores.loading || ledger.loading || payouts.loading ? (
        <LoadingState />
      ) : scores.error || ledger.error || payouts.error ? (
        <ErrorState message={(scores.error || ledger.error || payouts.error)!} onRetry={() => { scores.refresh(); ledger.refresh(); payouts.refresh() }} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Available balance" value={formatGHS(user.payout_balance)} icon={DollarSign} tone="gold" />
            <StatCard label="Payout limit" value={formatGHS(user.payout_balance_limit_cedis)} icon={CreditCard} tone="brand" />
            <StatCard label="Latest score" value={latestScore ? latestScore.score.toFixed(1) : '—'} icon={BarChart3} tone="green" />
            <StatCard label="Payout requests" value={payouts.data.length} icon={Wallet} tone="brand" />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <h2 className="text-base font-bold text-ink">Ledger Entries</h2>
              {ledger.data.length === 0 ? (
                <p className="text-xs text-muted py-4">No ledger transactions yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {ledger.data.map((entry) => (
                    <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{entry.note || entry.type}</p>
                        <p className="text-[11px] text-muted">{formatDate(entry.created_at)}</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-emerald-accent">
                        {formatGHS(entry.amount_cedis)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="text-base font-bold text-ink">Payout History</h2>
              {payouts.data.length === 0 ? (
                <p className="text-xs text-muted py-4">No payout requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {payouts.data.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{formatGHS(p.amount_cedis)} · {p.momo_provider}</p>
                        <p className="text-[11px] text-muted">{p.momo_number} · {formatDate(p.created_at)}</p>
                      </div>
                      <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'gold'}>
                        {p.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <Modal open={payoutOpen} onClose={() => setPayoutOpen(false)} title="Request MoMo payout">
        <form onSubmit={handlePayout} className="space-y-4">
          <div><Label>Amount (GHS)</Label><Input type="number" step="0.01" min="1" value={form.amount_cedis} onChange={(e) => setForm({ ...form, amount_cedis: e.target.value })} required /></div>
          <div>
            <Label>Mobile Money provider</Label>
            <Select value={form.momo_provider} onChange={(e) => setForm({ ...form, momo_provider: e.target.value })}>
              <option value="MTN MoMo">MTN MoMo</option>
              <option value="Telecel Cash">Telecel Cash</option>
              <option value="AT Money">AT Money</option>
            </Select>
          </div>
          <div><Label>MoMo number</Label><Input type="tel" value={form.momo_number} onChange={(e) => setForm({ ...form, momo_number: e.target.value })} required /></div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPayoutOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Submit request</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
