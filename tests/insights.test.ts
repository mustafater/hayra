import { it, expect, vi, afterEach } from 'vitest'
import { Asset, Contract, Keypair, Networks, xdr } from '@stellar/stellar-sdk'
import { columns } from '../lib/challenges'
import { parseResponses, open } from '../services/feedback'
import { summarize } from '../services/metrics'
import { parameters, bytes } from '../lib/escrow-chain'
import { decodeEvent } from '../services/indexer'
afterEach(() => {
  vi.unstubAllEnvs()
})
it('counts unique members and exact UTC retention, independent of chart window', () => {
  const rows = [1, 2, 8, 8].map((d) => ({
    member: 'a',
    wallet: 'w',
    amount: 1n,
    date: new Date(Date.UTC(2026, 0, d)),
    n: 1,
  }))
  const report = summarize(rows, 7, new Date(Date.UTC(2026, 0, 8)))
  expect(report.stats).toMatchObject({
    D1: '100%',
    D7: '100%',
    D30: '—',
    DAU: 1,
    WAU: 1,
    MAU: 1,
    volume: '0.0000003',
    transactions: 3,
  })
})
it('protects workbook details and rejects malformed addresses', () => {
  vi.stubEnv('MAIL_KEY', '42'.repeat(32))
  const row = ['Test', 'a@example.org', Keypair.random().publicKey(), 4, 5, 'note', 'idea', 'No']
  const [record] = parseResponses([columns, row])
  expect(record.consent).toBe(false)
  expect(record.notes).not.toContain('@')
  expect(open(record.id, record.notes)).toMatchObject({ issues: 'note' })
  expect(() => open('wrong', record.notes)).toThrow()
  row[2] = 'bad'
  expect(() => parseResponses([columns, row])).toThrow()
})
it('builds identical approval parameters and preserves legacy ABI', () => {
  const contract = Asset.native().contractId(Networks.TESTNET)
  vi.stubEnv('HAYRA_ESCROW_V2_ID', contract)
  for (const key of ['ADMIN_WALLET', 'STELLAR_RECIPIENT', 'HAYRA_REVIEWER'])
    vi.stubEnv(key, Keypair.random().publicKey())
  const d = {
    id: 'aa'.repeat(32),
    proof: 'bb'.repeat(32),
    amount: '3',
    due: new Date(300000),
    contract,
  } as any
  const args = (method: string) => parameters(d, method, '', [], d.proof).map((x) => x.toXDR('hex'))
  expect(args('evidence')).toEqual(args('confirm_completion'))
  expect(args('evidence')).toHaveLength(5)
  d.contract = 'legacy'
  expect(args('evidence')).toHaveLength(2)
})
it('ignores failed calls and other contracts', () => {
  const id = Asset.native().contractId(Networks.TESTNET)
  const e = {
    contractId: new Contract(id),
    inSuccessfulContractCall: true,
    topic: [xdr.ScVal.scvSymbol('escrow'), bytes('cd'.repeat(32))],
    value: xdr.ScVal.scvSymbol('held'),
  } as any
  expect(decodeEvent(id, e)?.state).toBe('held')
  expect(decodeEvent('other', e)).toBeUndefined()
  expect(decodeEvent(id, { ...e, inSuccessfulContractCall: false })).toBeUndefined()
})

import { participantsFor } from '../services/metrics'
it('requires review and permission, distinguishes historical from active and deduplicates people', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((wallet, i) => ({
    member: i < 2 ? 'one' : wallet,
    wallet,
    n: 1,
    date: new Date(i === 2 ? 0 : 100),
    amount: 1n,
  }))
  const responses = rows.map((r) => ({
    wallet: r.wallet,
    consent: true,
    status: r.wallet === 'd' ? 'open' : 'verified',
  }))
  responses.push({ wallet: 'e', consent: false, status: 'verified' })
  const { participants, allParticipants } = participantsFor(rows, responses, new Date(50))
  expect(participants).toEqual(['b'])
  expect(allParticipants).toEqual(['b', 'c'])
})
