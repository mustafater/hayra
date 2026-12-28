import { Keypair } from '@stellar/stellar-sdk'
import { db } from '../lib/accounts'
import { deliver } from '../lib/mail'
import { locale } from '../lib/i18n'
import { contracts, prepareCall, server, settings } from '../lib/escrow-chain'
import { sync, reconcile } from './escrow'
import type { Escrow } from '@prisma/client'

export function reminder(d: Escrow, now: number) {
  const appeal = d.state === 'appeal'
  if (!appeal && d.state !== 'held') return
  const refundable = d.due && now >= d.due.getTime()
  const deadline = appeal ? d.appeal : refundable ? d.expires : d.due
  if (!deadline) return
  const days = Math.ceil((deadline.getTime() - now) / 86400000)
  if (days <= 0) return 'distribute'
  if ([7, 3, 1].includes(days)) return (appeal ? 'appeal' : refundable ? 'gift' : 'due') + days
  if (refundable && !appeal) return 'refundOpen'
}
async function processRow(row: Escrow) {
  for (const op of await db.escrowOp.findMany({ where: { escrowId: row.id, status: 'sent' } })) {
    if (!(await reconcile(op)) && op.expires.getTime() < Date.now() - 3600000) {
      await db.escrowOp.updateMany({
        where: { hash: op.hash, status: 'sent' },
        data: { status: 'unknown' },
      })
    }
  }
  await sync(row)
  const d = await db.escrow.findUniqueOrThrow({ where: { id: row.id } })
  const message = reminder(d, Date.now())
  if (!message) return
  if (message !== 'distribute') {
    const id = d.id + ':' + message
    await db.escrowNotice.upsert({ where: { id }, create: { id, escrowId: d.id, message }, update: {} })
    return
  }
  if (!process.env.HAYRA_RELAYER_SECRET) throw Error('Missing relayer')
  const signer = Keypair.fromSecret(process.env.HAYRA_RELAYER_SECRET)
  const actor = signer.publicKey()
  if ([d.donor, ...Object.values(settings()!)].includes(actor)) throw Error('Separate relayer required')
  const tx = await prepareCall(d, actor, 'distribute', [], d.consent)
  tx.sign(signer)
  await db.escrowOp.create({
    data: {
      hash: tx.hash().toString('hex'),
      actor,
      action: 'distribute',
      escrowId: d.id,
      status: 'sent',
      expires: new Date(Date.now() + 180000),
    },
  })
  await server.sendTransaction(tx)
}
export async function tick() {
  let errors = 0
  if (settings()) {
    const rows = await db.escrow.findMany({
      where: {
        contract: {in:contracts()},
        state: { in: ['pending', 'draft', 'held', 'review', 'appeal', 'disputed', 'return'] },
      },
    })
    for (const row of rows) {
      try {
        await processRow(row)
      } catch {
        errors++
      }
    }
  }
  const notices = await db.escrowNotice.findMany({
    where: { sent: null, retry: { lte: new Date() } },
    include: { escrow: true },
    orderBy: { created: 'asc' },
    take: 50,
  })
  for (const n of notices) {
    const lock = await db.escrowNotice.updateMany({
      where: { id: n.id, sent: null, retry: { lte: new Date() } },
      data: { retry: new Date(Date.now() + 3600000) },
    })
    if (!lock.count) continue
    try {
      const user = await db.member.findUniqueOrThrow({ where: { id: n.escrow.owner } })
      await deliver(db, user.email, 'escrow', 'escrow_' + n.message, locale(user.locale))
      await db.escrowNotice.update({ where: { id: n.id }, data: { sent: new Date() } })
    } catch {
      errors++
    }
  }
  return { errors }
}
