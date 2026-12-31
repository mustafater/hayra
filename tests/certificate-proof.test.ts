import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  Account,
  Contract,
  Keypair,
  Operation,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
} from '@stellar/stellar-sdk'
import { randomBytes } from 'node:crypto'
import { certificate } from '../services/certificates'
import { address, bytes, net } from '../lib/escrow-chain'

const queries = vi.hoisted(() => ({
  donation: { findUnique: vi.fn() },
  escrowOp: { findUnique: vi.fn() },
  campaign: { findUnique: vi.fn() },
  disclosure: { findFirst: vi.fn() },
}))
vi.mock('../lib/accounts', () => ({ db: queries }))
const donor = Keypair.random().publicKey(),
  charity = Keypair.random().publicKey()
const contract = StrKey.encodeContract(randomBytes(32))
const id = randomBytes(32).toString('hex'),
  proof = randomBytes(32).toString('hex')
const due = new Date(1800000000000)
const record = {
  donor,
  contract,
  id,
  proof,
  due,
  state: 'completed',
  owner: 'owner',
  campaign: 'example',
  amount: '1.0000000',
}
const op = { escrow: record, status: 'SUCCESS', actor: donor, action: 'confirm_completion' }
const args = [
  bytes(id),
  bytes(proof),
  address(charity),
  nativeToScVal(10000000n, { type: 'i128' }),
  nativeToScVal(1800000000n, { type: 'u64' }),
]
const session = (user: string | null = 'owner', wallet = donor) =>
  ({ user: user ? { id: user } : null, addresses: [wallet] }) as Parameters<typeof certificate>[2]
const fetchMock = vi.fn()
function envelope(operation = new Contract(contract).call('confirm_completion', ...args)) {
  const tx = new TransactionBuilder(new Account(donor, '1'), { networkPassphrase: net, fee: '100' })
    .addOperation(operation)
    .setTimeout(120)
    .build()
  const hash = tx.hash().toString('hex')
  return {
    hash,
    envelope_xdr: tx.toXDR(),
    successful: true,
    operation_count: 1,
    source_account: donor,
    created_at: due.toISOString(),
  }
}
beforeEach(() => {
  vi.stubEnv('HAYRA_ESCROW_V2_ID', contract)
  vi.stubGlobal('fetch', fetchMock)
  queries.escrowOp.findUnique.mockResolvedValue(op)
})
afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('requires a completed donor confirmation and a matching account for private receipts', async () => {
  for (const candidate of [
    null,
    { ...op, status: 'sent' },
    { ...op, actor: charity },
    { ...op, action: 'deposit' },
    { ...op, escrow: { ...record, state: 'held' } },
    { ...op, escrow: { ...record, contract: 'unknown' } },
  ]) {
    queries.escrowOp.findUnique.mockResolvedValueOnce(candidate)
    expect(await certificate(id, 'tr')).toBeNull()
  }
  for (const ctx of [session(null), session('other'), session('owner', charity)]) {
    expect(await certificate(id, 'tr', ctx)).toBeNull()
  }
  expect(fetchMock).not.toHaveBeenCalled()
})

it('verifies the Soroban envelope before issuing a localized receipt', async () => {
  const tx = envelope()
  fetchMock.mockResolvedValueOnce(Response.json(tx))
  queries.campaign.findUnique.mockResolvedValueOnce({ translations: [{ title: 'Water' }] })
  expect(await certificate(tx.hash, 'en', session())).toEqual({
    hash: tx.hash,
    amount: record.amount,
    kind: 'escrow',
    title: 'Water',
    date: tx.created_at,
  })
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }))
  await expect(certificate(tx.hash, 'en')).rejects.toThrow('Horizon unavailable')
})

it('rejects incorrect transaction identity, source, operation, contract or payout parameters', async () => {
  const tx = envelope()
  const instance = new Contract(contract)
  const another = new Contract(StrKey.encodeContract(randomBytes(32)))
  const wrongArgs = [
    [bytes(proof), ...args.slice(1)],
    [args[0], bytes(id), ...args.slice(2)],
    args.slice(0, 2),
    [...args.slice(0, 3), nativeToScVal(2n), args[4]],
    [...args.slice(0, 4), nativeToScVal(1n)],
  ]
  for (const item of [
    { ...tx, successful: false },
    { ...tx, operation_count: 2 },
    { ...tx, hash: id },
    { ...tx, source_account: charity },
    envelope(Operation.manageData({ name: 'test', value: 'value' })),
    envelope(instance.call('deposit', ...args)),
    envelope(another.call('confirm_completion', ...args)),
    ...wrongArgs.map((values) => envelope(instance.call('confirm_completion', ...values))),
  ]) {
    fetchMock.mockResolvedValueOnce(Response.json(item))
    expect(await certificate(item.hash, 'tr')).toBeNull()
  }
  expect(queries.campaign.findUnique).not.toHaveBeenCalled()
})

it('requires approved disclosure for historical proxy donations and validates the payment', async () => {
  const direct = {
    id,
    stage: 0,
    memberId: null,
    wallet: donor,
    recipient: charity,
    amount: record.amount,
    hash: id,
    campaign: 'water',
    consent: 'yes',
  }
  queries.donation.findUnique.mockResolvedValue(direct).mockResolvedValueOnce({ ...direct, stage: -1 })
  expect(await certificate(id, 'tr')).toBeNull()
  for (const ctx of [session(null), session('owner', charity), session()]) {
    expect(await certificate(id, 'tr', ctx)).toBeNull()
  }
  expect(fetchMock).not.toHaveBeenCalled()
  queries.disclosure.findFirst.mockResolvedValue({ state: 'approved' })
  const payment = { type: 'payment', from: donor, to: charity, asset_type: 'native', amount: record.amount }
  for (const amount of ['2.0000000', record.amount]) {
    fetchMock
      .mockResolvedValueOnce(Response.json({ ...envelope(), hash: id }))
      .mockResolvedValueOnce(Response.json({ _embedded: { records: [{ ...payment, amount }] } }))
    const result = await certificate(id, 'en', session())
    if (amount === record.amount) expect(result).toMatchObject({ kind: 'direct', title: 'water' })
    else expect(result).toBeNull()
  }
})
