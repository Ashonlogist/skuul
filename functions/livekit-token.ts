import { gql, ok, bad } from './_utils/gql'
import { getConfig } from './_utils/config'

// POST /v1/functions/livekit-token  body: { classroomId, role: 'teacher'|'viewer' }
// Issues a LiveKit JWT so the browser can join the live classroom. Reads
// livekit.url / livekit.api_key / livekit.api_secret from public.app_config
// (fallback: LIVEKIT_* env vars). With VITE_STREAMING_PROVIDER=mock (the
// default) the app never calls this — it simulates the live stream locally.
// This endpoint is the real path.

export default async (req: any, res: any) => {
  try {
    const cfg = await getConfig('livekit.url', 'livekit.api_key', 'livekit.api_secret')
    const livekitUrl = cfg['livekit.url'] || process.env.LIVEKIT_URL || ''
    const apiKey = cfg['livekit.api_key'] || process.env.LIVEKIT_API_KEY || ''
    const apiSecret = cfg['livekit.api_secret'] || process.env.LIVEKIT_API_SECRET || ''
    if (!apiKey || !apiSecret || !livekitUrl) {
      return bad(res, 'LiveKit is not configured (set livekit.api_secret in app_config)', 500)
    }

    const { classroomId, role } = req.body ?? {}
    if (!classroomId) return bad(res, 'classroomId is required')

    const user = await gql<{ user_profiles: { id: string; displayName: string }[] }>(
      `query { user_profiles(limit: 1) { id displayName } }`,
    )
    const identity = user.user_profiles?.[0]?.id ?? 'anonymous'
    const name = user.user_profiles?.[0]?.displayName ?? 'Skuuldent'

    // LiveKit JWT (claims spec): https://docs.livekit.io/home/authentication/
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
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const sigInput = `${b64(header)}.${b64(payload)}`
    const sig = Buffer.from(
      await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', Buffer.from(apiSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), Buffer.from(sigInput)),
    ).toString('base64url')

    return ok(res, { token: `${sigInput}.${sig}`, url: livekitUrl })
  } catch (e: any) {
    return bad(res, e?.message ?? 'livekit-token failed', 500)
  }
}
