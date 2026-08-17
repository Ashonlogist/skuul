import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/send-otp  body: { email }
// Generates a 6-digit OTP, stores it in user_otps, sends it via Resend API.

const RESEND_API_KEY = process.env.RESEND_API_KEY ?? ''

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export default async (req: any, res: any) => {
  try {
    const { email } = req.body ?? {}
    if (!email || typeof email !== 'string') return bad(res, 'email required')

    // Look up the user by email
    const { user_profiles: users } = await gql<{ user_profiles: { id: string; displayName?: string }[] }>(
      `query ($email: String!) { user_profiles(where: { email: { _eq: $email } }, limit: 1) { id displayName } }`,
      { email },
    )
    if (!users.length) return bad(res, 'No account found for this email', 404)

    const user = users[0]
    const otp = generateOtp()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString() // 10 minutes

    // Invalidate any existing OTPs for this user
    await gql(
      `mutation ($userId: uuid!) { update_user_otps(where: { user_id: { _eq: $userId }, used: { _eq: false } }, _set: { used: true }) { affected_rows } }`,
      { userId: user.id },
    )

    // Store new OTP
    await gql(
      `mutation ($userId: uuid!, $otp: String!, $expiresAt: timestamptz!) {
        insert_user_otps(objects: { user_id: $userId, otp: $otp, purpose: 'verify_email', expires_at: $expiresAt }) { affected_rows }
      }`,
      { userId: user.id, otp, expiresAt },
    )

    // Send via Resend API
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

    return ok(res, { ok: true })
  } catch (e: any) {
    return bad(res, e.message ?? 'Failed to send OTP', 500)
  }
}
