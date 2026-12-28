import { db, json } from '@/lib/accounts'

export async function GET() {
  try {
    await db.campaign.findFirst({ select: { id: true } })
    return json({ ok: true })
  } catch {
    return json({ ok: false }, 503)
  }
}
