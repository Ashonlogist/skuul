import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function cors() {
  return new Response('ok', { status: 204, headers: CORS })
}

export function supaAdmin() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
}

export function ok(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  })
}

export function bad(message: string, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  })
}

export async function getConfig(sb: ReturnType<typeof supaAdmin>, ...keys: string[]): Promise<Record<string, string>> {
  const { data } = await sb.from('app_config').select('key, value')
  const byKey: Record<string, string> = {}
  for (const row of data ?? []) byKey[row.key] = row.value
  const out: Record<string, string> = {}
  for (const k of keys) out[k] = byKey[k] ?? ''
  return out
}

export async function lookupUserByEmail(sb: ReturnType<typeof supaAdmin>, email: string) {
  const { data, error } = await sb.from('users').select('id, display_name').eq('email', email).limit(1).single()
  if (error || !data) return null
  return data as { id: string; display_name: string }
}
