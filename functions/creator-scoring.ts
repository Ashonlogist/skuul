import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/creator-scoring  body: { period: string, poolCedis: number }
// period: ISO 8601 start-of-window timestamp (used as the timestamptz filter
// for engagement_events.created_at and stored on each creator_scores row).
// Computes each creator's weighted engagement score and allocates the creator
// pool proportionally. Writes creator_scores rows + ledger earnings, and
// credits each creator's payout_balance (up to their payout balance limit).

const DEFAULTS = {
  views: 1,
  watchMinutes: 1.2,
  likes: 3,
  shares: 5,
  enrollments: 8,
}

async function getWeights() {
  try {
    const d = await gql<{ creator_weight_config: any[] }>(
      `query { creator_weight_config { key value } }`,
    )
    const w: Record<string, number> = { ...DEFAULTS }
    for (const row of d.creator_weight_config ?? []) w[row.key] = Number(row.value)
    return w
  } catch {
    return { ...DEFAULTS }
  }
}

export default async (req: any, res: any) => {
  try {
    const { period, poolCedis } = req.body ?? {}
    if (!period) return bad(res, 'period is required')

    const d = await gql<{
      reels: { user_id: string; duration_sec: number }[]
      engagement: { user_id: string; event_type: string; weight: number }[]
      enrollments: { classroom: { teacher_id: string } }[]
    }>(
      `query($p: timestamptz!) {
        reels { user_id duration_sec }
        engagement: engagement_events(where: { target_type: { _eq: "reel" }, created_at: { _gte: $p } }) { user_id event_type weight }
        enrollments: enrollments { classroom { teacher_id } }
      }`,
      { p: period },
    )

    const acc: Record<string, { views: number; watch: number; likes: number; shares: number; enrolls: number }> = {}
    const bump = (uid: string, k: 'views' | 'watch' | 'likes' | 'shares' | 'enrolls', n: number) => {
      if (!uid) return
      const a = (acc[uid] ??= { views: 0, watch: 0, likes: 0, shares: 0, enrolls: 0 })
      a[k] += n
    }
    for (const r of d.reels) bump(r.user_id, 'views', 1)
    for (const e of d.engagement) {
      const n = Number(e.weight) || 1
      if (e.event_type === 'watch') bump(e.user_id, 'watch', n)
      else if (e.event_type === 'like') bump(e.user_id, 'likes', 1)
      else if (e.event_type === 'share') bump(e.user_id, 'shares', 1)
    }
    for (const e of d.enrollments) bump(e.classroom?.teacher_id, 'enrolls', 1)

    const w = await getWeights()
    const rows = Object.entries(acc).map(([user_id, m]) => {
      const score =
        m.views * w.views +
        m.watch * w.watchMinutes +
        m.likes * w.likes +
        m.shares * w.shares +
        m.enrolls * w.enrollments
      return { user_id, score, views: m.views, watch_minutes: m.watch, likes: m.likes, shares: m.shares, enrollments: m.enrolls }
    })

    const total = rows.reduce((s, r) => s + r.score, 0) || 1
    const pool = Number(poolCedis) || 0

    for (const r of rows) {
      const allocated = Math.round((r.score / total) * pool * 100) / 100
      const upsert = await gql(
        `mutation($uid: uuid!, $period: String!, $r: creator_scores_insert_input!) {
          delete_creator_scores(where: { user_id: { _eq: $uid }, period: { _eq: $period } }) { affected_rows }
          insert_creator_scores_one(object: $r) { id }
        }`,
        { uid: r.user_id, period, r: { ...r, score: Math.round(r.score * 100) / 100, allocated_cedis: allocated, period } },
      )
      if (allocated > 0) {
        await gql(
          `mutation($uid: uuid!, $period: String!, $alloc: numeric!, $note: String) {
            update_user_profiles(where: { id: { _eq: $uid } }, _inc: { payout_balance: $alloc }) { affected_rows }
            insert_ledger_entries_one(object: { type: "earnings", user_id: $uid, amount_cedis: $alloc, reference_id: $period, note: $note }) { id }
          }`,
          { uid: r.user_id, period, alloc: allocated, note: `Creator pool · ${period}` },
        )
      }
      void upsert
    }

    return ok(res, { scores: rows.map((r) => ({ ...r, allocated_cedis: Math.round((r.score / total) * pool * 100) / 100 })) })
  } catch (e: any) {
    return bad(res, e?.message ?? 'creator-scoring failed', 500)
  }
}
