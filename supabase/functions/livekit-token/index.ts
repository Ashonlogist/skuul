import { supaAdmin, ok, bad, getConfig } from '../_shared/supa.ts'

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
      const { classroomId, role } = await req.json()
      if (!classroomId) return bad('classroomId is required')

      const sb = supaAdmin()
      const cfg = await getConfig(sb, 'livekit.url', 'livekit.api_key', 'livekit.api_secret')
      const livekitUrl = cfg['livekit.url'] || Deno.env.get('LIVEKIT_URL') || ''
      const apiKey = cfg['livekit.api_key'] || Deno.env.get('LIVEKIT_API_KEY') || ''
      const apiSecret = cfg['livekit.api_secret'] || Deno.env.get('LIVEKIT_API_SECRET') || ''
      if (!apiKey || !apiSecret || !livekitUrl) {
        return bad('LiveKit is not configured (set livekit.api_secret in app_config)', 500)
      }

      const authHeader = req.headers.get('Authorization')
      let identity = 'anonymous'
      let name = 'Skuuldent'
      if (authHeader) {
        const token = authHeader.replace('Bearer ', '')
        const { data: { user } } = await sb.auth.getUser(token)
        if (user) {
          identity = user.id
          name = user.user_metadata?.display_name ?? user.email ?? 'Skuuldent'
        }
      }

      const header = { alg: 'HS256', typ: 'JWT', kid: apiKey }
      const now = Math.floor(Date.now() / 1000)
      const payload = {
        iss: apiKey,
        nbf: now,
        exp: now + 60 * 60 * 4,
        sub: identity,
        name,
        video: {
          room: `classroom_${classroomId}`,
          roomJoin: true,
          canPublish: role === 'teacher',
          canSubscribe: true,
          canPublishData: role === 'teacher',
        },
      }
      const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      const sigInput = `${b64(header)}.${b64(payload)}`
      const encoder = new TextEncoder()
      const key = await crypto.subtle.importKey('raw', encoder.encode(apiSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(sigInput))
      const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

      return ok({ token: `${sigInput}.${sig}`, url: livekitUrl })
    } catch (e: any) {
      return bad(e?.message ?? 'livekit-token failed', 500)
    }
  },
}
