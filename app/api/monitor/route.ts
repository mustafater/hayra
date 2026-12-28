import { timingSafeEqual } from 'node:crypto'
import { digest, json } from '@/lib/accounts'
import { probe } from '@/services/monitoring'
export async function POST(req: Request) {
  const key = process.env.HAYRA_CRON_TOKEN
  if (
    !key ||
    key.length < 32 ||
    !timingSafeEqual(
      Buffer.from(digest('Bearer ' + key)),
      Buffer.from(digest(req.headers.get('authorization') || '')),
    )
  )
    return json({}, 403)
  await probe()
  return json({ ok: true })
}
