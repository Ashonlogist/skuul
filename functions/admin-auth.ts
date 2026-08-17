import { gql, ok, bad } from './_utils/gql'
import { getConfig } from './_utils/config'

// POST /v1/functions/admin-auth  body: { action: 'login', username, password }
// Verifies the platform admin against admin.username + admin.password_hash in
// public.app_config (fallback: ADMIN_USERNAME / ADMIN_PASSWORD_HASH env), then
// returns an AdminSession for the admin user (identified by ADMIN_USER_ID,
// falling back to an admin-role user).

export default async (req: any, res: any) => {
  try {
    const { action, username, password } = req.body ?? {}
    if (action !== 'login') return bad(res, 'unknown action')

    const cfg = await getConfig('admin.username', 'admin.password_hash')
    const expectedUser = cfg['admin.username'] || process.env.ADMIN_USERNAME || ''
    const hash = cfg['admin.password_hash'] || process.env.ADMIN_PASSWORD_HASH || ''
    if (!expectedUser || !hash) return bad(res, 'admin auth is not configured', 500)
    if (username !== expectedUser) return bad(res, 'invalid credentials', 401)

    let okHash = false
    try {
      const bcrypt = await import('bcryptjs')
      okHash = await bcrypt.compare(password ?? '', hash)
    } catch {
      const crypto = await import('crypto')
      const h = crypto.createHash('sha256').update(password ?? '').digest('hex')
      okHash = h === hash.replace(/^\$sha256\$/, '')
    }
    if (!okHash) return bad(res, 'invalid credentials', 401)

    const adminUserId = process.env.ADMIN_USER_ID
    const { user_profiles: users } = await gql<{ user_profiles: { id: string; displayName: string; role: string }[] }>(
      adminUserId
        ? `query($id: uuid!) { user_profiles(where: { id: { _eq: $id } }) { id displayName role } }`
        : `query { user_profiles(where: { role: { _eq: "platform_admin" } }) { id displayName role } }`,
      adminUserId ? { id: adminUserId } : {},
    )
    const admin = users?.[0] ?? { id: adminUserId ?? 'admin', displayName: 'Admin', role: 'platform_admin' }

    const session = {
      adminUserId: admin.id,
      adminName: admin.displayName ?? 'Admin',
      role: admin.role ?? 'platform_admin',
      username,
      loggedInAt: new Date().toISOString(),
    }
    return ok(res, { session })
  } catch (e: any) {
    return bad(res, e?.message ?? 'admin-auth failed', 500)
  }
}
