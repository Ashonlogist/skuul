import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/payout-pool-health  body: {}
// Returns the creator payout pool health: subscription revenue, the 50% share
// allocated to creators, what is already paid out vs pending review.

export default async (req: any, res: any) => {
  try {
    const d = await gql<{
      subs_aggregate: { aggregate: { sum: { price_cedis: number } } }
      paid_aggregate: { aggregate: { sum: { amount_cedis: number } } }
      pending_aggregate: { aggregate: { sum: { amount_cedis: number } } }
    }>(
      `query {
        subs_aggregate: subscriptions_aggregate(where: { status: { _eq: "active" } }) { aggregate { sum { price_cedis } } }
        paid_aggregate: payouts_aggregate(where: { status: { _in: ["approved", "paid"] } }) { aggregate { sum { amount_cedis } } }
        pending_aggregate: payouts_aggregate(where: { status: { _eq: "pending" } }) { aggregate { sum { amount_cedis } } }
      }`,
    )

    const subscriptionRevenueCedis = d.subs_aggregate?.aggregate?.sum?.price_cedis ?? 0
    const health = {
      subscriptionRevenueCedis,
      totalAllocatedCedis: Math.round(subscriptionRevenueCedis * 0.5 * 100) / 100,
      totalPaidCedis: d.paid_aggregate?.aggregate?.sum?.amount_cedis ?? 0,
      pendingCedis: d.pending_aggregate?.aggregate?.sum?.amount_cedis ?? 0,
    }
    return ok(res, { health })
  } catch (e: any) {
    return bad(res, e?.message ?? 'payout-pool-health failed', 500)
  }
}
