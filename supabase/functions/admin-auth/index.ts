import { supaAdmin, ok, bad, getConfig, lookupUserByEmail } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function corsResponse(body?: string) {
  return new Response(body ?? null, { status: 204, headers: CORS_HEADERS })
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return corsResponse()
    }
    try {
      if (req.method !== 'POST') return bad('POST only', 405)
      const { action, username, password } = await req.json()
      if (action !== 'login') return bad('unknown action')

      const sb = supaAdmin()
      const cfg = await getConfig(sb, 'admin.username', 'admin.password_hash')
      const expectedUser = cfg['admin.username'] || Deno.env.get('ADMIN_USERNAME') || ''
      const hash = cfg['admin.password_hash'] || Deno.env.get('ADMIN_PASSWORD_HASH') || ''
      if (!expectedUser || !hash) return bad('admin auth is not configured', 500)
      if (username !== expectedUser) return bad('invalid credentials', 401)

      let okHash = false
      try {
        const bcrypt = await import('https://esm.sh/bcryptjs@2.4.3')
        okHash = await bcrypt.compare(password ?? '', hash)
      } catch {
        const encoder = new TextEncoder()
        const data = encoder.encode(password ?? '')
        const hashBuffer = await crypto.subtle.digest('SHA-256', data)
        const h = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('')
        okHash = h === hash.replace(/^\$sha256\$/, '')
      }
      if (!okHash) return bad('invalid credentials', 401)

      const adminUserId = Deno.env.get('ADMIN_USER_ID')
      let admin: { id: string; display_name: string; role: string }

      if (adminUserId) {
        const { data } = await sb.from('users').select('id, display_name, role').eq('id', adminUserId).single()
        admin = data ?? { id: adminUserId, display_name: 'Admin', role: 'platform_admin' }
      } else {
        const { data } = await sb.from('users').select('id, display_name, role').eq('role', 'platform_admin').limit(1).single()
        admin = data ?? { id: 'admin', display_name: 'Admin', role: 'platform_admin' }
      }

      return ok({
        session: {
          adminUserId: admin.id,
          adminName: admin.display_name ?? 'Admin',
          role: admin.role ?? 'platform_admin',
          username,
          loggedInAt: new Date().toISOString(),
        },
      })
    } catch (e: any) {
      return bad(e?.message ?? 'admin-auth failed', 500)
    }
  },
}
