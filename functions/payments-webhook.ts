import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/payments-webhook
// The payment aggregator (Paystack/Flutterwave) calls this when a charge
// succeeds or a subscription is created. In production verify the webhook
// signature from the raw body (req.rawBody) using the aggregator's secret:
//   VITE_PAYMENTS_PROVIDER=pagseguro etc. -> verify before trusting events.
// The mock provider from the app calls this directly after checkout so the
// loop (init -> verify -> webhook -> order paid) is complete in test mode.
//
// body: { provider, providerRef, status: 'success'|'failed', amountCedis?,
//         kind: 'purchase'|'subscription', userId?, itemId? }

async function resolveOrderByRef(providerRef: string) {
  const d = await gql<{ orders: { id: string; buyer_id: string; items: any; status: string }[] }>(
    `query($r: String!) { orders(where: { provider_ref: { _eq: $r } }) { id buyer_id items status } }`,
    { r: providerRef },
  )
  return d.orders?.[0]
}

export default async (req: any, res: any) => {
  try {
    const body = req.body ?? {}
    const { providerRef, status } = body
    if (!providerRef) return bad(res, 'providerRef is required')

    if (status === 'success') {
      const order = await resolveOrderByRef(providerRef)
      if (order && order.status !== 'paid') {
        await gql(
          `mutation($id: uuid!) { update_orders_by_pk(pk_columns: { id: $id }, _set: { status: "paid" }) { id } }`,
          { id: order.id },
        )
        const items: { id: string }[] = Array.isArray(order.items) ? order.items : []
        for (const it of items) {
          if (!it?.id) continue
          await gql(
            `mutation($u: uuid!, $i: uuid!) {
              insert_library_items_one(object: { user_id: $u, item_id: $i }) { id }
              insert_ledger_entries_one(object: { type: "purchase", user_id: $u, amount_cedis: 0, reference_id: $i }) { id }
            }`,
            { u: order.buyer_id, i: it.id },
          )
        }
      }

      // Subscriptions: mark active + flip the user's subscribed flag.
      await gql(
        `mutation($r: String!) {
          update_subscriptions(where: { provider_ref: { _eq: $r }, status: { _eq: "pending" } }, _set: { status: "active" }) { affected_rows }
        }`,
        { r: providerRef },
      )
    }

    return ok(res, { received: true })
  } catch (e: any) {
    return bad(res, e?.message ?? 'payments-webhook failed', 500)
  }
}
