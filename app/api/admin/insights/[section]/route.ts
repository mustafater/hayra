import {reviewHistory} from '@/services/reviews'
import { acceptsOrigin } from '@/lib/origin'
import { NextRequest } from 'next/server'
import { context, db, json } from '@/lib/accounts'
import { projectLinks, checks } from '@/lib/insights'
import { metrics } from '@/services/metrics'
import { monitoring } from '@/services/monitoring'
import { feedback, saveFeedback } from '@/services/feedback'
type Route = { params: Promise<{ section: string }> }
export async function GET(req: NextRequest, { params }: Route) {
  if (!(await context(req)).admin) return json({}, 403)
  const { section } = await params
  const days = Number(req.nextUrl.searchParams.get('days'))
  switch (section) {
    case 'metrics':
      return json(await metrics([7, 30, 90].includes(days) ? days : 30))
    case 'monitoring':
      return json(await monitoring())
    case 'feedback':
      return json({ rows: await feedback(), reviews: await reviewHistory() })
    case 'events':
      return json({
        events: await db.chainEvent.findMany({
          orderBy: [{ ledger: 'desc' }, { id: 'desc' }],
          take: 100,
        }),
      })
    case 'security':
    case 'project-status':
      const visible = section === 'security' ? checks : [...projectLinks, ...checks]
      const people = section === 'project-status' ? await metrics(30) : null
      return json({
        proofs: Object.fromEntries((await db.reviewEvidence.findMany({ where: { item: { in: visible } } })).map((x) => [x.item, x.link])),
        participants: people?.participants,
        allParticipants: people?.allParticipants,
      })
    case 'stream': {
      const encoder = new TextEncoder()
      let last = ''
      let count = 0
      return new Response(
        new ReadableStream({
          async pull(controller) {
            if (count++ > 0) await new Promise((resolve) => setTimeout(resolve, 5000))
            if (req.signal.aborted || count >= 12 || !(await context(req)).admin) {
              controller.close()
              return
            }
            const state = await db.chainEvent.findFirst({
              orderBy: [{ ledger: 'desc' }, { id: 'desc' }],
              select: { id: true },
            })
            const id = state?.id || '-'
            controller.enqueue(
              encoder.encode(id !== last || count % 3 === 0 ? 'data: refresh\n\n' : ': keepalive\n\n'),
            )
            last = id
          },
        }),
        {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store',
            'X-Accel-Buffering': 'no',
          },
        },
      )
    }
    default:
      return json({}, 404)
  }
}
export async function POST(req: NextRequest, { params }: Route) {
  if (
    !acceptsOrigin(req.headers.get('origin')) ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    !(await context(req)).admin
  )
    return json({}, 403)
  const { section } = await params
  try {
    const raw = await req.text()
    if (raw.length > 1000000) return json({}, 413)
    const body = JSON.parse(raw)
    if (section === 'feedback') return json(await saveFeedback(body))
    const { item, link } = body
    const keys =
      section === 'security'
        ? checks
        : section === 'project-status'
          ? projectLinks
          : []
    if (
      !keys.includes(item) ||
      typeof link !== 'string' ||
      link.length > 512 ||
      (link && (!/^https:\/\//.test(link) || new URL(link).username || new URL(link).password))
    )
      return json({}, 400)
    if (!link) return json(await db.reviewEvidence.deleteMany({ where: { item } }))
    return json(
      await db.reviewEvidence.upsert({ where: { item }, create: { item, link }, update: { link } }),
    )
  } catch {
    return json({}, 400)
  }
}
