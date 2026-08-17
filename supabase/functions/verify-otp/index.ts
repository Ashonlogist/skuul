import { supaAdmin, ok, bad, lookupUserByEmail } from '../_shared/supa.ts'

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
      const { email, otp } = await req.json()
      if (!email || !otp) return bad('email and otp required')

      const sb = supaAdmin()
      const user = await lookupUserByEmail(sb, email)
      if (!user) return bad('No account found', 404)

      // Find matching unused non-expired OTP
      const { data: otps } = await sb.from('user_otps')
        .select('id')
        .eq('user_id', user.id)
        .eq('otp', otp)
        .eq('used', false)
        .gt('expires_at', new Date().toISOString())
        .limit(1)

      if (!otps?.length) return bad('Invalid or expired code', 401)

      // Mark OTP as used
      await sb.from('user_otps').update({ used: true }).eq('id', otps[0].id)

      // Mark email verified in auth.users via admin API
      const { error: authErr } = await sb.auth.admin.updateUserById(user.id, {
        email_verified: true,
      })
      if (authErr) console.error('auth update error:', authErr.message)

      // Also mark in public.users
      await sb.from('users').update({ email_verified: true }).eq('id', user.id)

      return ok({ ok: true })
    } catch (e: any) {
      return bad(e.message ?? 'Failed to verify OTP', 500)
    }
  },
}
