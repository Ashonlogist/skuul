import { supaAdmin, ok, bad } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const DEFAULTS = {
  views: 1,
  watchMinutes: 1.2,
  likes: 3,
  shares: 5,
  enrollments: 8,
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    try {
      if (req.method !== 'POST') return bad('POST only', 405)
      const { period, poolCedis } = await req.json()
      if (!period) return bad('period is required')

      const sb = supaAdmin()

      const { data: weightRows } = await sb.from('creator_weight_config').select('key, value')
      const w = { ...DEFAULTS }
      for (const row of weightRows ?? []) w[row.key as keyof typeof w] = Number(row.value)

      const [
        { data: reels },
        { data: engagement },
        { data: enrollments },
      ] = await Promise.all([
        sb.from('reels').select('user_id, duration_sec'),
        sb.from('engagement_events').select('user_id, event_type, weight').eq('target_type', 'reel').gte('created_at', period),
        sb.from('enrollments').select('classrooms(teacher_id)'),
      ])

      const acc: Record<string, { views: number; watch: number; likes: number; shares: number; enrolls: number }> = {}
      const bump = (uid: string, k: 'views' | 'watch' | 'likes' | 'shares' | 'enrolls', n: number) => {
        if (!uid) return
        const a = (acc[uid] ??= { views: 0, watch: 0, likes: 0, shares: 0, enrolls: 0 })
        a[k] += n
      }
      for (const r of reels ?? []) bump(r.user_id, 'views', 1)
      for (const e of engagement ?? []) {
        const n = Number(e.weight) || 1
        if (e.event_type === 'watch') bump(e.user_id, 'watch', n)
        else if (e.event_type === 'like') bump(e.user_id, 'likes', 1)
        else if (e.event_type === 'share') bump(e.user_id, 'shares', 1)
      }
      for (const e of enrollments ?? []) {
        const teacherId = (e.classrooms as any)?.teacher_id
        bump(teacherId, 'enrolls', 1)
      }

      const rows = Object.entries(acc).map(([user_id, m]) => {
        const score = m.views * w.views + m.watch * w.watchMinutes + m.likes * w.likes + m.shares * w.shares + m.enrolls * w.enrollments
        return { user_id, score, views: m.views, watch_minutes: m.watch, likes: m.likes, shares: m.shares, enrollments: m.enrolls }
      })

      const total = rows.reduce((s, r) => s + r.score, 0) || 1
      const pool = Number(poolCedis) || 0

      for (const r of rows) {
        const allocated = Math.round((r.score / total) * pool * 100) / 100
        await sb.from('creator_scores').delete().eq('user_id', r.user_id).eq('period', period)
        await sb.from('creator_scores').insert({
          user_id: r.user_id,
          period,
          score: Math.round(r.score * 100) / 100,
          allocated_cedis: allocated,
          views: r.views,
          watch_minutes: r.watch_minutes,
          likes: r.likes,
          shares: r.shares,
          enrollments: r.enrollments,
        })
        if (allocated > 0) {
          await sb.rpc('increment_payout_balance', { uid: r.user_id, amount: allocated }).then(() => {}).catch(() => {
            return sb.from('users').select('payout_balance').eq('id', r.user_id).single().then(({ data }) => {
              if (data) return sb.from('users').update({ payout_balance: Number(data.payout_balance) + allocated }).eq('id', r.user_id)
            })
          })
          await sb.from('ledger_entries').insert({
            type: 'earnings',
            user_id: r.user_id,
            amount_cedis: allocated,
            reference_id: period,
            note: `Creator pool · ${period}`,
          })
        }
      }

      return ok({ scores: rows.map(r => ({ ...r, allocated_cedis: Math.round((r.score / total) * pool * 100) / 100 })) })
    } catch (e: any) {
      return bad(e?.message ?? 'creator-scoring failed', 500)
    }
  },
}
