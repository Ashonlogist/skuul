import { supaAdmin, ok, bad } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    try {
      if (req.method !== 'POST') return bad('POST only', 405)

      const sb = supaAdmin()
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

      const [
        { count: totalSkuuldents },
        { data: recentUsers },
        { data: signups },
        { data: orders },
        { data: subs },
        { data: schools },
        { data: reels },
        { data: creators },
        { count: pendingReels },
        { count: pendingPosts },
        { count: pendingItems },
        { data: pendingPayouts },
        { data: paidPayouts },
      ] = await Promise.all([
        sb.from('users').select('*', { count: 'exact', head: true }),
        sb.from('users').select('id').gte('updated_at', cutoff),
        sb.from('users').select('created_at').order('created_at', { ascending: true }),
        sb.from('orders').select('total_cedis, status').eq('status', 'paid'),
        sb.from('subscriptions').select('price_cedis, status'),
        sb.from('schools').select('id, name'),
        sb.from('reels').select('user_id'),
        sb.from('users').select('id, display_name').neq('role', 'platform_admin'),
        sb.from('reels').select('*', { count: 'exact', head: true }).eq('moderation_status', 'pending'),
        sb.from('long_form_posts').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        sb.from('marketplace_items').select('*', { count: 'exact', head: true }).eq('moderation_status', 'pending'),
        sb.from('payouts').select('amount_cedis').eq('status', 'pending'),
        sb.from('payouts').select('amount_cedis').eq('status', 'paid'),
      ])

      const sum = (rows: any[]) => (rows ?? []).reduce((s: number, r: any) => s + Number(r.total_cedis ?? r.price_cedis ?? 0), 0)
      const revenueCedis = sum(orders ?? [])
      const activeSubs = (subs ?? []).filter((s: any) => s.status === 'active')
      const subscriptionRevenueCedis = sum(activeSubs)
      const takeRateCedis = Math.round((revenueCedis + subscriptionRevenueCedis) * 0.2 * 100) / 100

      const reelCountByUser: Record<string, number> = {}
      for (const r of reels ?? []) reelCountByUser[r.user_id] = (reelCountByUser[r.user_id] ?? 0) + 1

      const signupsByDay: Record<string, number> = {}
      for (const s of signups ?? []) {
        const day = (s.created_at ?? '').slice(0, 10)
        if (day) signupsByDay[day] = (signupsByDay[day] ?? 0) + 1
      }

      const schoolIds = (schools ?? []).map((s: any) => s.id)
      let topSchools: any[] = []
      if (schoolIds.length) {
        const { data: claims } = await sb.from('school_claims').select('school_id')
        const claimCountBySchool: Record<string, number> = {}
        for (const c of claims ?? []) claimCountBySchool[c.school_id] = (claimCountBySchool[c.school_id] ?? 0) + 1
        topSchools = (schools ?? [])
          .map((s: any) => ({ schoolId: s.id, schoolName: s.name, score: claimCountBySchool[s.id] ?? 0 }))
          .sort((a: any, b: any) => b.score - a.score)
          .slice(0, 5)
      }

      const topCreators = (creators ?? [])
        .map((c: any) => ({ userId: c.id, displayName: c.display_name ?? '', score: reelCountByUser[c.id] ?? 0 }))
        .sort((a: any, b: any) => b.score - a.score)
        .slice(0, 5)

      const analytics = {
        activeSkuuldents: recentUsers?.length ?? 0,
        totalSkuuldents: totalSkuuldents ?? 0,
        signupsByDay: Object.entries(signupsByDay).map(([date, count]) => ({ date, count })),
        revenueCedis,
        subscriptionRevenueCedis,
        takeRateCedis,
        topSchools,
        topCreators,
        payoutPool: {
          subscriptionRevenueCedis,
          totalAllocatedCedis: subscriptionRevenueCedis * 0.5,
          totalPaidCedis: (paidPayouts ?? []).reduce((s: number, r: any) => s + Number(r.amount_cedis ?? 0), 0),
          pendingCedis: (pendingPayouts ?? []).reduce((s: number, r: any) => s + Number(r.amount_cedis ?? 0), 0),
        },
        contentModerationQueue: (pendingReels ?? 0) + (pendingPosts ?? 0) + (pendingItems ?? 0),
      }

      return ok({ analytics })
    } catch (e: any) {
      return bad(e?.message ?? 'admin-analytics failed', 500)
    }
  },
}
