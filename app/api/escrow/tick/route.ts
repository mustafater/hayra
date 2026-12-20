import { timingSafeEqual } from 'node:crypto'
import { NextRequest } from 'next/server'
import { fail, json, digest } from '../../../../lib/accounts'
import { tick } from '../../../../services/escrow-worker'
export async function POST(req: NextRequest) {
  const token = process.env.HAYRA_CRON_TOKEN
  if (
    !token ||
    token.length < 32 ||
    !timingSafeEqual(
      Buffer.from(digest('Bearer ' + token)),
      Buffer.from(digest(req.headers.get('authorization') || '')),
    )
  )
    return fail('Yetki gerekli.', 403)
  try {
    return json(await tick())
  } catch {
    return fail('Zincir durumunu sorgulayın.', 503)
  }
}
