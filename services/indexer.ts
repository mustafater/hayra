import { scValToNative, type rpc } from '@stellar/stellar-sdk'
import { db } from '../lib/accounts'
import { contracts, server } from '../lib/escrow-chain'

export function decodeEvent(contract: string, event: rpc.Api.EventResponse) {
  if (
    !event.inSuccessfulContractCall ||
    event.contractId?.contractId() !== contract ||
    event.topic.length !== 2 ||
    scValToNative(event.topic[0]) !== 'escrow'
  )
    return
  const escrowId = Buffer.from(scValToNative(event.topic[1])).toString('hex')
  const state = String(scValToNative(event.value))
  if (escrowId.length !== 64 || !/^\w{1,9}$/.test(state)) return
  return {
    id: event.id,
    contract,
    ledger: event.ledger,
    escrowId,
    state,
    hash: event.txHash,
    created: new Date(event.ledgerClosedAt),
  }
}
export async function indexContract(contract: string, source = server) {
  const saved = await db.chainCursor.findUnique({ where: { contract } })
  const { oldestLedger, latestLedger } = await source.getHealth()
  if (saved && saved.ledger < oldestLedger - 1) throw Error('RETENTION_GAP')
  const position = saved
    ? { cursor: saved.cursor }
    : { startLedger: Math.max(oldestLedger, latestLedger - 9999) }
  const page = await source.getEvents({
    ...position,
    filters: [{ type: 'contract', contractIds: [contract] }],
    limit: 100,
  })
  const data = page.events.flatMap((e) => decodeEvent(contract, e) ?? [])
  const cursor = page.cursor
  if (!cursor) throw Error('CURSOR')
  const ledger = page.events.length === 100 ? page.events[99].ledger : page.latestLedger
  await db.$transaction(async (tx) => {
    if (saved) {
      const result = await tx.chainCursor.updateMany({
        where: { contract, cursor: saved.cursor },
        data: { cursor, ledger },
      })
      if (!result.count) return
    } else await tx.chainCursor.create({ data: { contract, cursor, ledger } })
    await tx.chainEvent.createMany({ data, skipDuplicates: true })
  })
}
export async function indexAll() {
  for (const contract of contracts()) await indexContract(contract)
}
