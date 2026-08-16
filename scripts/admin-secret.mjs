// Generates the $sha256$ admin password hash for VITE_ADMIN_PASSWORD_HASH.
// Usage: node scripts/admin-secret.mjs "your-password"
// The Nhost function nhost/functions/admin-auth.ts accepts this format.

import { createHash } from 'node:crypto'

const pass = process.argv[2]
if (!pass) {
  console.error('Usage: node scripts/admin-secret.mjs "<password>"')
  process.exit(1)
}
const hash = createHash('sha256').update(pass).digest('hex')
console.log(`$sha256$${hash}`)
