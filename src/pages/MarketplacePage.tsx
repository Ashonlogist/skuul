import { useMemo, useState } from 'react'
import { Library, Plus, Search, ShoppingBag } from 'lucide-react'
import { api } from '../lib/api'
import type { LibraryItem, MarketplaceItem, Order } from '../lib/types'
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
  Tabs,
  Textarea,
} from '../components/ui'
import { formatDate, formatGHS, nowIso } from '../lib/utils'

export function MarketplacePage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [tab, setTab] = useState<'shop' | 'library'>('shop')
  const [search, setSearch] = useState('')
  const [sellOpen, setSellOpen] = useState(false)
  const [buyItem, setBuyItem] = useState<MarketplaceItem | null>(null)
  const [paymentMethod, setPaymentMethod] = useState('MTN MoMo')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', kind: 'textbook', price_cedis: '0' })

  const items = useApiList<MarketplaceItem>('marketplace_items', { limit: 100 })
  const library = useApiList<LibraryItem>('library_items', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))

  const ownedIds = new Set(library.data.map((l) => l.item_id))
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.data.filter((it) => !q || `${it.title} ${it.description || ''} ${it.kind}`.toLowerCase().includes(q))
  }, [items.data, search])

  const myLibraryItems = useMemo(
    () => library.data.map((l) => ({ lib: l, item: items.data.find((it) => it.id === l.item_id) })).filter((x) => x.item),
    [library.data, items.data]
  )

  const handleSell = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to list an item.')
    setBusy(true)
    const res = await api.create<MarketplaceItem>('marketplace_items', {
      seller_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      kind: form.kind,
      school_id: user.school_id ?? null,
      price_cedis: Number(form.price_cedis) || 0,
      status: 'active',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not list item.')
    success('Listing published!')
    setSellOpen(false)
    setForm({ title: '', description: '', kind: 'textbook', price_cedis: '0' })
    items.refresh()
  }

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !buyItem) return showError('Sign in to place an order.')
    setBusy(true)
    const ordRes = await api.create<Order>('orders', {
      user_id: user.id,
      item_id: buyItem.id,
      payment_method: paymentMethod,
      amount_cedis: buyItem.price_cedis,
      status: 'pending',
    })
    setBusy(false)
    if (!ordRes.ok) return showError(ordRes.error ?? 'Order failed.')
    success(`Order created (${paymentMethod}). Complete payment via Paystack/provider webhook to unlock in Library.`)
    setBuyItem(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Economy"
        title="Marketplace"
        description="Textbooks, past questions, notes, flashcards, and school supplies in GHS."
        actions={
          <Button onClick={() => setSellOpen(true)}>
            <Plus className="w-4 h-4" /> List item
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'shop', label: 'Browse', count: items.data.length },
            { id: 'library', label: 'My Library', count: myLibraryItems.length },
          ]}
        />
        {tab === 'shop' && (
          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input placeholder="Search listings…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>
        )}
      </div>

      {items.loading ? (
        <LoadingState label="Loading marketplace…" />
      ) : items.error ? (
        <ErrorState message={items.error} onRetry={items.refresh} />
      ) : tab === 'shop' ? (
        filtered.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No marketplace listings yet"
            description="List study notes, past questions, or school supplies to start selling."
            action={<Button onClick={() => setSellOpen(true)}>List first item</Button>}
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => {
              const owned = ownedIds.has(item.id)
              return (
                <Card key={item.id} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="brand" className="capitalize">{item.kind.replace(/_/g, ' ')}</Badge>
                    <span className="text-sm font-bold text-gold">{formatGHS(item.price_cedis)}</span>
                  </div>
                  <h3 className="text-base font-bold text-ink">{item.title}</h3>
                  {item.description && <p className="text-xs text-muted flex-1">{item.description}</p>}
                  <div className="pt-3 border-t border-line">
                    {owned ? (
                      <Badge tone="green">Owned in Library</Badge>
                    ) : (
                      <Button full size="sm" onClick={() => setBuyItem(item)}>
                        Order · {formatGHS(item.price_cedis)}
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )
      ) : myLibraryItems.length === 0 ? (
        <EmptyState icon={Library} title="Your library is empty" description="Purchased digital items will appear here once paid orders are granted." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {myLibraryItems.map(({ lib, item }) => (
            <Card key={lib.id} className="space-y-1.5">
              <Badge tone="green">Purchased</Badge>
              <h3 className="text-base font-bold text-ink">{item!.title}</h3>
              <p className="text-xs text-muted">Added {formatDate(lib.purchased_at || nowIso())}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={sellOpen} onClose={() => setSellOpen(false)} title="List marketplace item">
        <form onSubmit={handleSell} className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Type</Label>
              <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="textbook">Textbook</option>
                <option value="past_questions">Past questions</option>
                <option value="notes">Notes</option>
                <option value="flashcards">Flashcards</option>
                <option value="merch">Merch</option>
              </Select>
            </div>
            <div>
              <Label>Price (GHS)</Label>
              <Input type="number" step="0.01" min="0" value={form.price_cedis} onChange={(e) => setForm({ ...form, price_cedis: e.target.value })} required />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSellOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Publish listing</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(buyItem)} onClose={() => setBuyItem(null)} title="Create order" subtitle={buyItem?.title}>
        <form onSubmit={handleOrder} className="space-y-4">
          <p className="text-sm text-ink">Total: <strong>{formatGHS(buyItem?.price_cedis)}</strong></p>
          <div>
            <Label>Payment method</Label>
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="MTN MoMo">MTN MoMo</option>
              <option value="Telecel Cash">Telecel Cash</option>
              <option value="AT Money">AT Money</option>
              <option value="Card">Card</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setBuyItem(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Place order</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
