import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/creator-settings
//   body: { action: 'get-weights' } -> { weights }
//   body: { action: 'set-weights', weights: {...} } -> { weights }

const KEYS = ['views', 'watchMinutes', 'likes', 'shares', 'enrollments'] as const

export default async (req: any, res: any) => {
  try {
    const { action, weights } = req.body ?? {}
    if (action === 'get-weights') {
      const d = await gql<{ creator_weight_config: { key: string; value: number }[] }>(
        `query { creator_weight_config { key value } }`,
      )
      const w: Record<string, number> = {}
      for (const row of d.creator_weight_config ?? []) w[row.key] = Number(row.value)
      return ok(res, { weights: w })
    }

    if (action === 'set-weights') {
      if (!weights || typeof weights !== 'object') return bad(res, 'weights object required')
      for (const key of KEYS) {
        const value = Number(weights[key])
        if (Number.isNaN(value)) continue
        await gql(
          `mutation($key: String!, $value: numeric!) {
            insert_creator_weight_config_one(object: { key: $key, value: $value })
              on_conflict { constraint: creator_weight_config_pkey, update_columns: [value] }
          }`,
          { key, value },
        )
      }
      return ok(res, { weights })
    }

    return bad(res, 'unknown action')
  } catch (e: any) {
    return bad(res, e?.message ?? 'creator-settings failed', 500)
  }
}
