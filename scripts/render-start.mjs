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

// Full schema creation is restricted to an empty dedicated database.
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
  // An existing deployment may predate the optional ratings and inbox columns.
  // Apply only the reviewed, transactional, additive patch. Never push schema changes here.
  const [experience] = await db.$queryRaw`
    SELECT to_regclass('"ProductReview"') IS NOT NULL AND EXISTS (
      SELECT FROM information_schema.columns WHERE table_schema=current_schema()
      AND table_name='EscrowNotice' AND column_name='readAt'
    ) AS ready`
  if (!experience.ready) {
    execFileSync(process.execPath, [
      'node_modules/prisma/build/index.js', 'db', 'execute',
      '--schema', 'prisma/schema.prisma', '--file', 'prisma/experience.sql',
    ], { stdio: 'pipe', timeout: 60000 })
  }
  await db.productReview.findFirst({ select: { memberId: true } })
  await db.escrowNotice.findFirst({ select: { readAt: true } })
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
