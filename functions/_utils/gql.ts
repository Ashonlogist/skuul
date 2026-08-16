// Shared helper for Nhost serverless functions: runs admin-secret GraphQL.
// Uses the Nhost Admin Secret so RLS never blocks these server-side jobs.

const subdomain = process.env.NHOST_SUBDOMAIN
const region = process.env.NHOST_REGION
const graphqlUrl =
  process.env.NHOST_GRAPHQL_URL && process.env.NHOST_GRAPHQL_URL.length > 0
    ? process.env.NHOST_GRAPHQL_URL
    : process.env.NHOST_BACKEND_URL && process.env.NHOST_BACKEND_URL.length > 0
      ? `${process.env.NHOST_BACKEND_URL}/v1/graphql`
      : `https://${subdomain}.graphql.${region}.nhost.run/v1/graphql`

const headers: Record<string, string> = {
  'content-type': 'application/json',
  'x-hasura-admin-secret': process.env.NHOST_ADMIN_SECRET ?? '',
}

export async function gql<T = unknown>(query: string, vars: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(graphqlUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables: vars }),
  })
  const json = await res.json()
  if (json.errors) {
    throw new Error(json.errors.map((e: { message: string }) => e.message).join('; '))
  }
  return json.data as T
}

export const ok = (res: any, data: unknown) => res.status(200).json(data)
export const bad = (res: any, message: string, code = 400) => res.status(code).json({ error: message })
