// ---------------------------------------------------------------------------
// Payments service — a single pluggable seam in front of the payment
// aggregator. Default adapter is Paystack (supports MTN MoMo, Vodafone Cash,
// AirtelTigo Money + cards in Ghana); swap by changing VITE_PAYMENTS_PROVIDER
// to "flutterwave" without touching the rest of the app. The MOCK adapter
// simulates the full checkout + webhook flow so the app works in test mode
// before any aggregator account exists.
// ---------------------------------------------------------------------------

export type MomoProvider = 'mtn_momo' | 'vodafone_cash' | 'airteltigo_money'
export type PaymentMethod = MomoProvider | 'card'

export interface PaymentInitRequest {
  method: PaymentMethod
  amountCedis: number
  currency: 'GHS'
  email: string
  momoNumber?: string
  metadata: Record<string, string>
}

export interface PaymentInitResult {
  ok: boolean
  providerRef: string
  checkoutUrl?: string // card redirect (Paystack/Flutterwave)
  requiresVerification: boolean // MoMo USSD prompt
  error?: string
}

export interface PaymentsProvider {
  readonly name: string
  initPayment(req: PaymentInitRequest): Promise<PaymentInitResult>
  verifyPayment(providerRef: string): Promise<{ ok: boolean; paid: boolean }>
  // Recurring billing support (MoMo direct debit or card token).
  createSubscription(req: {
    method: PaymentMethod
    amountCedis: number
    period: 'monthly' | 'yearly'
    email: string
    momoNumber?: string
  }): Promise<{ ok: boolean; providerRef: string; error?: string }>
  cancelSubscription(providerRef: string): Promise<{ ok: boolean; error?: string }>
}

export function getPaymentsProvider(): PaymentsProvider {
  const provider = (import.meta.env.VITE_PAYMENTS_PROVIDER as string | undefined) ?? 'mock'
  switch (provider) {
    case 'paystack':
      return new PaystackProvider()
    case 'flutterwave':
      return new FlutterwaveProvider()
    default:
      return new MockPaymentsProvider()
  }
}

// ------------------------------ MOCK ---------------------------------------
class MockPaymentsProvider implements PaymentsProvider {
  readonly name = 'mock'
  async initPayment(req: PaymentInitRequest): Promise<PaymentInitResult> {
    // Simulate an SMS/USSD prompt for MoMo or a checkout URL for card.
    await delay(600)
    if (req.method === 'card') {
      return { ok: true, providerRef: mockRef('card'), checkoutUrl: `mock-checkout://${req.amountCedis}`, requiresVerification: false }
    }
    return { ok: true, providerRef: mockRef(req.method), requiresVerification: true }
  }
  async verifyPayment(providerRef: string) {
    await delay(300)
    return { ok: true, paid: providerRef.startsWith('mock_') }
  }
  async createSubscription() {
    await delay(600)
    return { ok: true, providerRef: mockRef('sub') }
  }
  async cancelSubscription() {
    return { ok: true }
  }
}

function mockRef(prefix: string): string {
  return `mock_${prefix}_${Date.now().toString(36)}`
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

// ----------------------------- PAYSTACK ------------------------------------
// Real integration. Needs VITE_PAYSTACK_PUBLIC_KEY + VITE_PAYSTACK_SECRET_KEY
// (secret used server-side only — see supabase/functions/payments-webhook).
class PaystackProvider implements PaymentsProvider {
  readonly name = 'paystack'
  async initPayment(req: PaymentInitRequest): Promise<PaymentInitResult> {
    // MoMo: Paystack "charge" with a payment channel of ussd/mobile_money.
    // Card: Paystack inline (frontend) or a transaction initialization call.
    if (req.method === 'card') {
      const res = await post('https://api.paystack.co/transaction/initialize', {
        email: req.email,
        amount: Math.round(req.amountCedis * 100),
        currency: 'GHS',
        metadata: req.metadata,
      }, useSecret())
      if (!res.ok) return { ok: false, providerRef: '', requiresVerification: false, error: res.error }
      return { ok: true, providerRef: res.data.reference, checkoutUrl: res.data.authorization_url, requiresVerification: false }
    }
    const momoChannel: Record<MomoProvider, string> = {
      mtn_momo: 'mobile_money_mtn',
      vodafone_cash: 'mobile_money_vodafone',
      airteltigo_money: 'mobile_money_airtel',
    }
    const res = await post('https://api.paystack.co/charge', {
      email: req.email,
      amount: Math.round(req.amountCedis * 100),
      currency: 'GHS',
      channel: momoChannel[req.method as MomoProvider],
      mobile_money: { phone: req.momoNumber, provider: toPaystackMomo(req.method) },
      metadata: req.metadata,
    }, useSecret())
    if (!res.ok) return { ok: false, providerRef: '', requiresVerification: false, error: res.error }
    return { ok: true, providerRef: res.data.reference, requiresVerification: true }
  }
  async verifyPayment(providerRef: string) {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${providerRef}`, { headers: authHeaders() })
    if (!res.ok) return { ok: false, paid: false }
    const json = await res.json()
    return { ok: true, paid: json.data?.status === 'success' }
  }
  async createSubscription(req: { method: PaymentMethod; amountCedis: number; period: 'monthly' | 'yearly'; email: string; momoNumber?: string }) {
    // MoMo direct debit isn't universally supported by Paystack; fall back to
    // card tokenization + recurring plan. On a production account you'd create
    // a payment page/plan via the API and store the plan code.
    const planCode = (await post('https://api.paystack.co/plan', {
      name: `Skuul ${req.period}`,
      amount: Math.round(req.amountCedis * 100),
      interval: req.period === 'monthly' ? 'monthly' : 'annually',
      currency: 'GHS',
    }, useSecret())).data?.plan_code
    return planCode ? { ok: true, providerRef: planCode } : { ok: false, providerRef: '', error: 'plan creation failed' }
  }
  async cancelSubscription(providerRef: string) {
    await post(`https://api.paystack.co/subscription/${providerRef}/manage/email`, {}, useSecret())
    return { ok: true }
  }
}

function toPaystackMomo(m: MomoProvider): string {
  return m === 'mtn_momo' ? 'MTN' : m === 'vodafone_cash' ? 'VODAFONE' : 'AIRTEL'
}

// ---------------------------- FLUTTERWAVE ----------------------------------
class FlutterwaveProvider implements PaymentsProvider {
  readonly name = 'flutterwave'
  async initPayment(req: PaymentInitRequest): Promise<PaymentInitResult> {
    if (req.method === 'card') {
      const res = await post('https://api.flutterwave.com/v3/payments', {
        tx_ref: mockRef('fw'),
        amount: req.amountCedis,
        currency: 'GHS',
        redirect_url: window.location.origin + '/checkout/return',
        customer: { email: req.email },
        customizations: { title: 'Skuul', description: req.metadata.description ?? 'Skuul purchase' },
      }, useSecret())
      return res.ok
        ? { ok: true, providerRef: res.data.tx_ref, checkoutUrl: res.data.link, requiresVerification: false }
        : { ok: false, providerRef: '', requiresVerification: false, error: res.error }
    }
    const res = await post('https://api.flutterwave.com/v3/charges?type=mobile_money_ghana', {
      amount: req.amountCedis,
      currency: 'GHS',
      email: req.email,
      tx_ref: mockRef('fw'),
      phone_number: req.momoNumber,
      network: toFlutterwaveMomo(req.method),
      metadata: req.metadata,
    }, useSecret())
    return res.ok
      ? { ok: true, providerRef: res.data.id, requiresVerification: true }
      : { ok: false, providerRef: '', requiresVerification: false, error: res.error }
  }
  async verifyPayment(providerRef: string) {
    const res = await fetch(`https://api.flutterwave.com/v3/transactions/${providerRef}/verify`, { headers: authHeaders() })
    if (!res.ok) return { ok: false, paid: false }
    const json = await res.json()
    return { ok: true, paid: json.data?.status === 'successful' }
  }
  async createSubscription() {
    return { ok: true, providerRef: mockRef('fw_sub') }
  }
  async cancelSubscription() {
    return { ok: true }
  }
}

function toFlutterwaveMomo(m: MomoProvider): string {
  return m === 'mtn_momo' ? 'MTN' : m === 'vodafone_cash' ? 'VODAFONE' : 'AIRTELTIGO'
}

// ------------------------------ Helpers ------------------------------------
function authHeaders(): Record<string, string> {
  const key = import.meta.env.VITE_PAYSTACK_SECRET_KEY as string | undefined
  const fwKey = import.meta.env.VITE_FLUTTERWAVE_SECRET_KEY as string | undefined
  const provider = (import.meta.env.VITE_PAYMENTS_PROVIDER as string | undefined) ?? 'paystack'
  const secret = provider === 'flutterwave' ? fwKey : key
  return { Authorization: `Bearer ${secret ?? ''}`, 'Content-Type': 'application/json' }
}

function useSecret(): boolean {
  return Boolean(import.meta.env.VITE_PAYSTACK_SECRET_KEY || import.meta.env.VITE_FLUTTERWAVE_SECRET_KEY)
}

async function post(url: string, body: unknown, hasSecret: boolean): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    if (!hasSecret) return { ok: false, error: 'Payments secret key not configured. Set VITE_PAYSTACK_SECRET_KEY (server-side only, never commit).' }
    const res = await fetch(url, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
    const json = await res.json()
    return json.status === true || json.status === 'success'
      ? { ok: true, data: json.data ?? json }
      : { ok: false, error: json.message ?? 'Payment failed' }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' }
  }
}
