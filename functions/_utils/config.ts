import { gql } from './gql'

// Reads app configuration from the public.app_config table. Functions use the
// injected admin secret to query it, so the table itself exposes no roles.
// process.env remains a fallback for local development.
export async function getConfig(...keys: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  try {
    const d = await gql<{ app_config: { key: string; value: string }[] }>(
      `query { app_config { key value } }`,
    )
    const byKey: Record<string, string> = {}
    for (const row of d.app_config ?? []) byKey[row.key] = row.value
    for (const k of keys) out[k] = byKey[k] ?? ''
  } catch {
    // fall through to process.env defaults
  }
  return out
}
