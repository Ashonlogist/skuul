import { supaAdmin, ok, bad, lookupUserByEmail } from '../_shared/supa.ts'

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export default {
  fetch: async (req: Request) => {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    try {
      if (req.method !== 'POST') return bad('POST only', 405)
      const { email } = await req.json()
      if (!email || typeof email !== 'string') return bad('email required')

      const sb = supaAdmin()
      const user = await lookupUserByEmail(sb, email)
      if (!user) return bad('No account found for this email', 404)

      const otp = generateOtp()
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()

      // Invalidate existing OTPs
      await sb.from('user_otps').update({ used: true }).eq('user_id', user.id).eq('used', false)

      // Store new OTP
      await sb.from('user_otps').insert({
        user_id: user.id,
        otp,
        purpose: 'verify_email',
        expires_at: expiresAt,
      })

      // Send via Resend API
      const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
      if (RESEND_API_KEY) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Skuul <skuul@ashonlogist.website>',
            to: [email],
            subject: 'Your Skuul verification code',
            html: `
              <div style="font-family:system-ui,-apple-system,sans-serif;max-width:400px;margin:0 auto;padding:32px;text-align:center;">
                <div style="font-size:24px;font-weight:800;color:#1a4f8a;margin-bottom:8px;">Skuul</div>
                <p style="font-size:14px;color:#374151;margin-bottom:24px;">Use this code to verify your email:</p>
                <div style="font-size:36px;font-weight:800;letter-spacing:8px;color:#1a4f8a;background:#f7f4ee;padding:16px;border-radius:12px;margin-bottom:24px;">${otp}</div>
                <p style="font-size:12px;color:#9aa1ab;">This code expires in 10 minutes. If you didn't request this, ignore this email.</p>
              </div>
            `,
          }),
        })
      }

      return ok({ ok: true })
    } catch (e: any) {
      return bad(e.message ?? 'Failed to send OTP', 500)
    }
  },
}
