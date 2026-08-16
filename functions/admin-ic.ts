import { ok } from './_utils/gql'

// TEMPORARY diagnostic: lists Hasura inconsistent metadata objects.
// DELETE AFTER USE. Do not keep deployed.

export default async (req: any, res: any) => {
  try {
    const url = process.env.NHOST_HASURA_URL ?? ''
    const headers = {
      'x-hasura-admin-secret': process.env.NHOST_ADMIN_SECRET ?? '',
      'content-type': 'application/json',
    }
    const r = await fetch(`${url}/v1/metadata`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'get_inconsistent_metadata', args: {} }),
    })
    const j = await r.json().catch(() => null)
    const r2 = await fetch(`${url}/v1/metadata`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'export_metadata',
        args: {
          tables: [
            { table: { name: 'schools', schema: 'public' } },
            { table: { name: 'enrollments', schema: 'public' } },
          ],
          allow_inconsistent_metadata: true,
        },
      }),
    })
    const j2 = await r2.json().catch(() => null)
    return ok(res, { status: r.status, url, ic: j, export: j2 })
  } catch (e: any) {
    return ok(res, { error: e?.message })
  }
}
