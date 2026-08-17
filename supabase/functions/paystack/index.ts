import { supaAdmin, ok, bad, getConfig } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
}

function corsResponse(body?: string) {
  return new Response(body ?? null, { status: 204, headers: CORS_HEADERS })
}

async function paystackPost(path: string, body: unknown, secretKey: string) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json()
  return json
}

async function paystackGet(path: string, secretKey: string) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  })
  const json = await res.json()
  return json
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') return corsResponse()
    try {
      const sb = supaAdmin()
      const cfg = await getConfig(sb, 'paystack.secret_key')
      const secretKey = cfg['paystack.secret_key']
      if (!secretKey) return bad('Paystack secret key not configured', 500)

      if (req.method === 'GET') {
        const url = new URL(req.url)
        const ref = url.searchParams.get('ref')
        if (!ref) return bad('missing ref')
        const json = await paystackGet(`/transaction/verify/${ref}`, secretKey)
        return ok({ status: json.data?.status, amount: json.data?.amount, reference: ref })
      }

      const { action } = await req.json()

      if (action === 'init-subscription') {
        const { email, amountCedis, period, metadata } = await req.json() as any
        if (!email || !amountCedis) return bad('missing email or amount')

        const json = await paystackPost('/transaction/initialize', {
          email,
          amount: Math.round(amountCedis * 100),
          currency: 'GHS',
          metadata: { ...metadata, period },
        }, secretKey)

        if (!json.status) return bad(json.message ?? 'Paystack init failed')
        return ok({
          reference: json.data.reference,
          authorizationUrl: json.data.authorization_url,
        })
      }

      if (action === 'charge-momo') {
        const { email, amountCedis, phone, provider, metadata } = await req.json() as any
        if (!email || !amountCedis || !phone) return bad('missing fields')

        const channelMap: Record<string, string> = {
          mtn_momo: 'mobile_money_mtn',
          vodafone_cash: 'mobile_money_vodafone',
          airteltigo_money: 'mobile_money_airtel',
        }
        const providerMap: Record<string, string> = {
          mtn_momo: 'MTN',
          vodafone_cash: 'VODAFONE',
          airteltigo_money: 'AIRTEL',
        }

        const json = await paystackPost('/charge', {
          email,
          amount: Math.round(amountCedis * 100),
          currency: 'GHS',
          channel: channelMap[provider] ?? 'mobile_money_mtn',
          mobile_money: { phone, provider: providerMap[provider] ?? 'MTN' },
          metadata,
        }, secretKey)

        if (!json.status) return bad(json.message ?? 'Paystack charge failed')
        return ok({ reference: json.data.reference, status: json.data.status })
      }

      if (action === 'verify') {
        const { reference } = await req.json() as any
        if (!reference) return bad('missing reference')
        const json = await paystackGet(`/transaction/verify/${reference}`, secretKey)
        return ok({ status: json.data?.status, paid: json.data?.status === 'success' })
      }

      return bad('unknown action')
    } catch (e: any) {
      return bad(e?.message ?? 'paystack function failed', 500)
    }
  },
}
