import { it, expect, vi } from 'vitest'
import { indexContract } from '../services/indexer'
import { db, random } from '../lib/accounts'
import { xdr } from '@stellar/stellar-sdk'
import { bytes } from '../lib/escrow-chain'
it('restarts at committed cursor, skips duplicates and keeps checkpoint during outage', async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET) throw Error('Isolated test runner required')
  const id = random()
  const source = {
    getHealth: async () => ({ oldestLedger: 1, latestLedger: 20 }),
    getEvents: vi
      .fn()
      .mockResolvedValue({
        latestLedger: 20,
        cursor: 'next',
        events: [
          {
            id,
            ledger: 19,
            ledgerClosedAt: new Date().toISOString(),
            txHash: id,
            contractId: { contractId: () => id },
            inSuccessfulContractCall: true,
            topic: [xdr.ScVal.scvSymbol('escrow'), bytes('ad'.repeat(32))],
            value: xdr.ScVal.scvSymbol('held'),
          },
        ],
      }),
  }
  try {
    await indexContract(id, source as any)
    await indexContract(id, source as any)
    expect(source.getEvents.mock.calls[1][0].cursor).toBe('next')
    expect(await db.chainEvent.count({ where: { contract: id } })).toBe(1)
    source.getEvents.mockRejectedValueOnce(Error('offline'))
    await expect(indexContract(id, source as any)).rejects.toThrow('offline')
    expect((await db.chainCursor.findUniqueOrThrow({ where: { contract: id } })).cursor).toBe('next')
  } finally {
    await db.chainEvent.deleteMany({ where: { contract: id } })
    await db.chainCursor.deleteMany({ where: { contract: id } })
  }
})

import { probe, monitoring } from '../services/monitoring'
it('records probe failures without storing remote messages', async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET) throw Error('Isolated test runner required')
  vi.stubEnv('HAYRA_ESCROW_V2_ID', '')
  vi.stubEnv('HAYRA_ESCROW_ID', '')
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error('sensitive test message')))
  const start = new Date()
  try {
    await probe()
    const { samples } = await monitoring()
    expect(samples.some((r) => r.kind === 'Horizon' && r.status === 503)).toBe(true)
    expect(JSON.stringify(samples)).not.toContain('sensitive test message')
  } finally {
    await db.healthSample.deleteMany({
      where: { kind: { in: ['PostgreSQL', 'Horizon', 'RPC'] }, created: { gte: start } },
    })
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }
})
