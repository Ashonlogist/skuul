import { supaAdmin, ok, bad, lookupUserByEmail, cors } from '../_shared/supa.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cors()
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
})
