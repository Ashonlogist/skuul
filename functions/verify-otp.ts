import { gql, ok, bad } from './_utils/gql'

// POST /v1/functions/verify-otp  body: { email, otp }
// Verifies the OTP and marks the user's email as verified in auth.

export default async (req: any, res: any) => {
  try {
    const { email, otp } = req.body ?? {}
    if (!email || !otp) return bad(res, 'email and otp required')

    // Look up user
    const { user_profiles: users } = await gql<{ user_profiles: { id: string }[] }>(
      `query ($email: String!) { user_profiles(where: { email: { _eq: $email } }, limit: 1) { id } }`,
      { email },
    )
    if (!users.length) return bad(res, 'No account found', 404)

    const user = users[0]

    // Find matching unused OTP that hasn't expired
    const { user_otps } = await gql<{ user_otps: { id: string }[] }>(
      `query ($userId: uuid!, $otp: String!) {
        user_otps(where: { user_id: { _eq: $userId }, otp: { _eq: $otp }, used: { _eq: false }, expires_at: { _gt: now() } }, limit: 1) { id }
      }`,
      { userId: user.id, otp },
    )

    if (!user_otps.length) return bad(res, 'Invalid or expired code', 401)

    // Mark OTP as used
    await gql(
      `mutation ($id: uuid!) { update_user_otps_by_pk(pk_columns: { id: $id }, _set: { used: true }) { id } }`,
      { id: user_otps[0].id },
    )

    // Mark email as verified in both auth.users and public.users
    const subdomain = process.env.NHOST_SUBDOMAIN
    const region = process.env.NHOST_REGION
    const hasuraUrl = `https://${subdomain}.hasura.${region}.nhost.run/v1/query`
    const adminSecret = process.env.NHOST_ADMIN_SECRET ?? ''

    await fetch(hasuraUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hasura-admin-secret': adminSecret,
      },
      body: JSON.stringify({
        type: 'run_sql',
        args: {
          source: 'default',
          sql: `UPDATE auth.users SET email_verified = true WHERE id = '${user.id}'; UPDATE public.users SET email_verified = true WHERE id = '${user.id}';`,
        },
      }),
    })

    return ok(res, { ok: true })
  } catch (e: any) {
    return bad(res, e.message ?? 'Failed to verify OTP', 500)
  }
}
