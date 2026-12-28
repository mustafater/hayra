import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { StrKey } from '@stellar/stellar-sdk'

const env = process.env
const site = new URL(env.APP_ORIGIN || env.RENDER_EXTERNAL_URL)
if (site.protocol !== 'https:' || site.username || site.password)
  throw Error('HTTPS origin required')
if (!StrKey.isValidEd25519PublicKey(env.ADMIN_WALLET || ''))
  throw Error('ADMIN_WALLET required')
if (!env.HAYRA_DEMO_KEY || env.HAYRA_DEMO_KEY.length < 32)
  throw Error('HAYRA_DEMO_KEY required')
env.APP_ORIGIN = site.origin
env.LOCAL_MAIL = '0'
env.MAIL_KEY = createHash('sha256').update(env.HAYRA_DEMO_KEY).digest('hex')

// Initialize only an empty dedicated database. Never reconcile an existing schema automatically.
const { PrismaClient } = await import('@prisma/client')
const db = new PrismaClient()
try {
  const [row] =
    await db.$queryRaw`SELECT count(*)::int AS tables FROM information_schema.tables WHERE table_schema=current_schema()`
  if (row.tables === 0) {
    execFileSync(
      process.execPath,
      ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate'],
      { stdio: 'pipe' },
    )
  }
  await db.reviewEvidence.count()
  if (!(await db.campaign.count())) await import('../seed.mjs')
} catch {
  console.error(
    'Demo database unavailable or schema incomplete. Check the Neon connection and migrations.',
  )
  process.exitCode = 1
} finally {
  await db.$disconnect()
}
if (!process.exitCode) {
  process.argv = [
    process.execPath,
    'next',
    'start',
    '-H',
    '0.0.0.0',
    '-p',
    env.PORT || '10000',
  ]
  await import('next/dist/bin/next')
}
