import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/admin-analytics  body: {}
// Aggregates platform numbers for the /admin Dashboard & Analytics tabs.
// Returns an AnalyticsSummary in the exact shape the frontend expects.

export default async (req: any, res: any) => {
  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const d = await gql<{
      user_profiles_aggregate: { aggregate: { count: number } }
      active_users_aggregate: { aggregate: { count: number } }
      signups: { created_at: string }[]
      orders: { total_cedis: number; status: string }[]
      subscriptions: { price_cedis: number; status: string }[]
      schools: { id: string; name: string; school_claims_aggregate?: { aggregate: { count: number } } }[]
      reels: { user_id: string }[]
      creators: { id: string; display_name: string }[]
      pending_reels: { aggregate: { count: number } }
      pending_posts: { aggregate: { count: number } }
      pending_items: { aggregate: { count: number } }
      pending_payouts_aggregate: { aggregate: { sum: { amount_cedis: number } } }
      paid_payouts_aggregate: { aggregate: { sum: { amount_cedis: number } } }
    }>(
      `query($cutoff: timestamptz!) {
        user_profiles_aggregate { aggregate { count } }
        active_users_aggregate: user_profiles_aggregate(where: { updated_at: { _gte: $cutoff } }) { aggregate { count } }
        signups: user_profiles(order_by: { created_at: asc }) { created_at }
        orders(where: { status: { _eq: "paid" } }) { total_cedis status }
        subscriptions { price_cedis status }
        schools { id name school_claims_aggregate { aggregate { count } } }
        reels { user_id }
        creators: user_profiles(where: { role: { _nin: ["platform_admin"] } }) { id displayName }
        pending_reels: reels_aggregate(where: { moderation_status: { _eq: "pending" } }) { aggregate { count } }
        pending_posts: long_form_posts_aggregate(where: { status: { _eq: "pending" } }) { aggregate { count } }
        pending_items: marketplace_items_aggregate(where: { moderation_status: { _eq: "pending" } }) { aggregate { count } }
        pending_payouts_aggregate: payouts_aggregate(where: { status: { _eq: "pending" } }) { aggregate { sum { amount_cedis } } }
        paid_payouts_aggregate: payouts_aggregate(where: { status: { _eq: "paid" } }) { aggregate { sum { amount_cedis } } }
      }`,
      { cutoff },
    )

    const sum = (rows: { total_cedis?: number; price_cedis?: number; status?: string }[]) =>
      rows.reduce((s, r) => s + Number(r.total_cedis ?? r.price_cedis ?? 0), 0)

    const revenueCedis = sum(d.orders ?? [])
    const subscriptionRevenueCedis = sum((d.subscriptions ?? []).filter((s) => s.status === 'active'))
    const takeRateCedis = Math.round((revenueCedis + subscriptionRevenueCedis) * 0.2 * 100) / 100

    const reelCountByUser: Record<string, number> = {}
    for (const r of d.reels ?? []) reelCountByUser[r.user_id] = (reelCountByUser[r.user_id] ?? 0) + 1

    const topSchools = (d.schools ?? [])
      .map((s) => ({ schoolId: s.id, schoolName: s.name, score: s.school_claims_aggregate?.aggregate?.count ?? 0 }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)

    const topCreators = (d.creators ?? [])
      .map((c) => ({ userId: c.id, displayName: c.displayName ?? '', score: reelCountByUser[c.id] ?? 0 }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)

    const signupsByDay: Record<string, number> = {}
    for (const s of d.signups ?? []) {
      const day = (s.created_at ?? '').slice(0, 10)
      if (day) signupsByDay[day] = (signupsByDay[day] ?? 0) + 1
    }

    const analytics = {
      activeSkuuldents: d.active_users_aggregate?.aggregate?.count ?? 0,
      totalSkuuldents: d.user_profiles_aggregate?.aggregate?.count ?? 0,
      signupsByDay: Object.entries(signupsByDay).map(([date, count]) => ({ date, count })),
      revenueCedis,
      subscriptionRevenueCedis,
      takeRateCedis,
      topSchools,
      topCreators,
      payoutPool: {
        subscriptionRevenueCedis,
        totalAllocatedCedis: subscriptionRevenueCedis * 0.5,
        totalPaidCedis: d.paid_payouts_aggregate?.aggregate?.sum?.amount_cedis ?? 0,
        pendingCedis: d.pending_payouts_aggregate?.aggregate?.sum?.amount_cedis ?? 0,
      },
      contentModerationQueue:
        (d.pending_reels?.aggregate?.count ?? 0) +
        (d.pending_posts?.aggregate?.count ?? 0) +
        (d.pending_items?.aggregate?.count ?? 0),
    }

    return ok(res, { analytics })
  } catch (e: any) {
    return bad(res, e?.message ?? 'admin-analytics failed', 500)
  }
}
