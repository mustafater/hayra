import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Account, Keypair, StrKey, Transaction, nativeToScVal } from '@stellar/stellar-sdk'
import { randomBytes } from 'node:crypto'
import { db, random, digest, sessionContext } from '../lib/accounts'
import { server, net, settings, parameters, snapshot, checkSettings } from '../lib/escrow-chain'
import { escrow, sync, validateFamily } from '../services/escrow'
import { allocate, stroops } from '../lib/shares'

const address = () => Keypair.random().publicKey()
const key = Keypair.random(),
  donor = key.publicKey(),
  reviewer = address(),
  admin = address(),
  charity = address()
const owner = random(),
  campaign = random(),
  contract = StrKey.encodeContract(randomBytes(32))
const family = [{ name: 'Sample', relation: 'son' as const, email: '', address: address(), units: 1 }]
const draft = {
  command: 'save',
  campaign,
  accept: true,
  lang: 'tr',
  amount: '3',
  expected: '3.0000000',
  family,
}
type Session = Awaited<ReturnType<typeof sessionContext>>
const guest = { addresses: [] } as unknown as Session
const member = { user: { id: owner, primary: donor }, addresses: [donor] } as Session
const manager = { ...guest, adminWallet: admin, admin: true }
const expert = { user: { id: random() }, signedWallet: reviewer, addresses: [reviewer] } as Session
const find = (id: string) => db.escrow.findUniqueOrThrow({ where: { id } })
const operations = (id: string) => db.escrowOp.findMany({ where: { escrowId: id } })
async function save(extra = {}) {
  const response = await escrow(member, { ...draft, ...extra })
  expect(response.status).toBe(200)
  return find((await response.json()).id)
}
function simulate(value: unknown, latestLedger = 1) {
  return {
    transactionData: {},
    latestLedger,
    result: { retval: nativeToScVal(value) },
  } as unknown as Awaited<ReturnType<typeof server.simulateTransaction>>
}
beforeEach(async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET || process.env.LOCAL_MAIL !== '1') throw Error('QA only')
  vi.stubEnv('ADMIN_WALLET', admin)
  vi.stubEnv('HAYRA_REVIEWER', reviewer)
  vi.stubEnv('STELLAR_RECIPIENT', charity)
  vi.stubEnv('HAYRA_ESCROW_V2_ID', contract)
  vi.stubEnv('HAYRA_ESCROW_ID', '')
  vi.spyOn(server, 'simulateTransaction').mockResolvedValue(simulate(settings()))
  vi.spyOn(server, 'getAccount').mockImplementation(async (a) => new Account(a, '1'))
  vi.spyOn(server, 'prepareTransaction').mockImplementation(async (tx) => tx as Transaction)
  vi.spyOn(server, 'sendTransaction').mockResolvedValue({ status: 'PENDING' } as never)
  vi.spyOn(server, 'getTransaction').mockResolvedValue({ status: 'SUCCESS' } as never)
  await db.campaign.create({ data: { id: campaign, title: 'QA', description: 'QA' } })
})
afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  if (!process.env.HAYRA_TEST_ADMIN_SECRET) return
  await db.escrowOp.deleteMany({ where: { escrow: { owner } } })
  await db.escrowNotice.deleteMany({ where: { escrow: { owner } } })
  await db.escrow.deleteMany({ where: { owner } })
  await db.adminEvent.deleteMany({ where: { memberId: owner } })
  await db.campaign.deleteMany({ where: { id: campaign } })
})

it('rejects invalid relatives, reserved accounts and incompatible share rules', () => {
  const person = family[0]
  for (const patch of [
    { name: '' },
    { email: 'invalid' },
    { email: 'a'.repeat(255) },
    { name: 'a'.repeat(101) },
    ...[admin, reviewer, charity, donor, 'invalid'].map((address) => ({ address })),
  ]) {
    expect(() => validateFamily([{ ...person, ...patch }], donor, '1', false)).toThrow('family')
  }
  expect(() => validateFamily(Array(13).fill(person), donor, '1', false)).toThrow('family')
  expect(() =>
    allocate([...family, { ...person, relation: 'wife' }, { ...person, relation: 'husband' }], '1'),
  ).toThrow()
  expect(allocate([...family, { ...person, relation: 'husband' }], '4')[1].stroops).toBe('10000000')
  for (const units of [0, 1.5, 1000001]) expect(() => allocate([{ ...person, units }], '1', true)).toThrow()
  expect(() => stroops('0.00000001')).toThrow()
})

it('requires a signed-in owner, current quote and explicit consent before storing a plan', async () => {
  expect((await escrow(guest, draft)).status).toBe(401)
  expect((await escrow(manager, draft)).status).toBe(400)
  for (const patch of [
    { accept: false },
    { campaign: null },
    { campaign: random() },
    { family: [] },
    { expected: '2' },
  ]) {
    expect((await escrow(member, { ...draft, ...patch })).status).toBe(400)
  }
  vi.stubEnv('STELLAR_RECIPIENT', donor)
  expect((await escrow(member, draft)).status).toBe(400)
  expect(await db.escrow.count({ where: { owner } })).toBe(0)
  expect((await escrow(member, { command: 'list', admin: true })).status).toBe(403)
  expect((await escrow(member, {})).status).toBe(400)
  expect((await escrow(member, { id: random() })).status).toBe(400)
})

it('allows only the reviewer to approve the exact expert plan and records the decision once', async () => {
  const { id, consent } = await save({ expert: true })
  const approve = { command: 'approve', id, confirmReview: true, consentHash: consent }
  const list = async (ctx: Session) =>
    (await (await escrow(ctx, { command: 'list' })).json()).rows.find((r: { id: string }) => r.id === id)
  expect((await list(expert)).family).toHaveLength(1)
  expect((await list(manager)).family).toEqual([])
  expect((await escrow(member, approve)).status).toBe(400)
  expect((await escrow(expert, { ...approve, consentHash: 'changed' })).status).toBe(400)
  expect((await escrow(expert, { ...approve, confirmReview: false })).status).toBe(400)
  expect((await escrow(member, { id, command: 'prepare', method: 'create_donation' })).status).toBe(400)
  expect((await escrow(expert, approve)).status).toBe(200)
  expect((await find(id)).state).toBe('pending')
  expect((await escrow(expert, approve)).status).toBe(403)
  expect(await db.adminEvent.count({ where: { memberId: owner, actor: reviewer } })).toBe(1)
})

it('checks the signed proposal, rejects unsigned submissions and never resends an accepted envelope', async () => {
  const { id, consent } = await save()
  const cmd = { id, command: 'prepare', method: 'create_donation', accept: true, consentHash: consent }
  for (const patch of [{ accept: false }, { consentHash: 'stale' }, { method: 'evidence' }]) {
    expect((await escrow(member, { ...cmd, ...patch })).status).toBe(403)
  }
  expect((await escrow(member, { ...cmd, method: 'confirm_completion' })).status).toBe(409)
  expect((await escrow(member, { ...cmd, method: 'update_beneficiaries' })).status).toBe(400)
  await db.escrow.update({ where: { id }, data: { contract: '' } })
  const { xdr } = await (await escrow(member, cmd)).json()
  expect(server.getAccount).toHaveBeenCalledWith(family[0].address)
  const submit = { id, command: 'submit', xdr }
  expect((await escrow(member, submit)).status).toBe(403)
  const tx = new Transaction(xdr, net)
  tx.sign(key)
  submit.xdr = tx.toXDR()
  expect((await escrow(manager, submit)).status).toBe(403)
  const d = await find(id)
  const status = {
    donor,
    amount: 30000000n,
    state: 'draft',
    consent: Buffer.from(consent, 'hex'),
    plan: [[family[0].address, 30000000n]],
  }
  vi.mocked(server.simulateTransaction).mockResolvedValue(simulate(status))
  for (let i = 0; i < 2; i++) expect((await escrow(member, submit)).status).toBe(200)
  expect(server.sendTransaction).toHaveBeenCalledTimes(1)
  expect((await find(id)).state).toBe('draft')
  await db.escrowOp.updateMany({ where: { escrowId: id }, data: { expires: new Date(0) } })
  expect((await escrow(member, submit)).status).toBe(403)
  expect(d.contract).toBe(contract)
})

it('reconciles beneficiary updates only with a known commitment and matching allocations', async () => {
  const { id, consent } = await save()
  const d = await db.escrow.update({ where: { id }, data: { state: 'draft' } })
  const cmd = { id, command: 'prepare', method: 'update_beneficiaries', accept: true, consentHash: consent }
  expect((await escrow(member, cmd)).status).toBe(400)
  const next = { ...family[0], address: address() }
  expect((await escrow(member, { ...cmd, family: [next] })).status).toBe(200)
  const [op] = await operations(id)
  expect(op.commitment).not.toBe(consent)
  const state = {
    donor,
    amount: 30000000n,
    state: 'draft',
    consent: Buffer.from(op.commitment!, 'hex'),
    plan: [[next.address, 30000000n]],
  }
  const change = (patch: object) =>
    vi.mocked(server.simulateTransaction).mockResolvedValue(simulate({ ...state, ...patch }))
  change({ consent: randomBytes(32) })
  await expect(sync(d)).rejects.toThrow('Unknown plan')
  for (const patch of [
    { donor: admin },
    { amount: 1n },
    { plan: [] },
    { plan: [[next.address, 1n]] },
    { plan: [[donor, 30000000n]] },
  ]) {
    change(patch)
    await expect(sync(d)).rejects.toThrow('Mismatch')
  }
  expect((await find(id)).consent).toBe(consent)
  change({})
  await sync(d)
  expect((await find(id)).consent).toBe(op.commitment)
  await sync(d)
  expect(await db.escrowNotice.count({ where: { escrowId: id, message: 'draft' } })).toBe(1)
})

it('binds both approvals to one proof, amount, recipient and due date', async () => {
  const { id, consent } = await save()
  const due = new Date(1800000000000)
  await db.escrow.update({ where: { id }, data: { state: 'held', due } })
  const cmd = { id, command: 'prepare', method: 'evidence', accept: true, consentHash: consent }
  for (const pdf of [null, 'invalid', 'JVBERi0' + 'a'.repeat(2800000)]) {
    expect((await escrow(manager, { ...cmd, pdf })).status).toBe(400)
  }
  const pdf = 'JVBERi0x'
  const first = await (await escrow(manager, { ...cmd, pdf })).json()
  const [op] = await operations(id)
  const doc = { id, command: 'document', hash: op.hash }
  expect((await escrow(member, doc)).status).toBe(403)
  await db.escrow.update({ where: { id }, data: { proof: op.commitment } })
  expect(await (await escrow(member, doc)).json()).toMatchObject({ pdf })
  const confirm = { ...cmd, method: 'confirm_completion' }
  expect((await escrow(member, { ...confirm, proofHash: random() })).status).toBe(409)
  const second = await (await escrow(member, { ...confirm, proofHash: op.commitment })).json()
  expect(first.proposal).toEqual([id, charity, '3.0000000 XLM', op.commitment, due.toISOString()])
  expect(second.proposal).toEqual(first.proposal)
  const rows = await (await escrow(member, { command: 'list' })).json()
  expect(rows.rows.find((r: { id: string }) => r.id === id).documents).toEqual([
    { action: 'evidence', hash: op.hash },
  ])
})

it('requires a matching report and explicit independent review before death verification', async () => {
  const { id, consent } = await save()
  await db.escrow.update({ where: { id }, data: { state: 'review' } })
  const cmd = { id, command: 'prepare', method: 'verify_death', accept: true, consentHash: consent }
  expect((await escrow(expert, cmd)).status).toBe(400)
  const pdf = 'JVBERi0x'
  expect((await escrow(manager, { ...cmd, method: 'report_death', pdf })).status).toBe(200)
  const [op] = await operations(id)
  await db.escrow.update({ where: { id }, data: { report: op.commitment } })
  expect((await escrow(expert, cmd)).status).toBe(400)
  expect(await (await escrow(expert, { id, command: 'document', hash: op.hash })).json()).toMatchObject({
    pdf,
  })
  expect((await escrow(expert, { ...cmd, confirmReview: true })).status).toBe(200)
  expect((await escrow(expert, { ...cmd, method: 'dispute' })).status).toBe(200)
  expect(server.sendTransaction).not.toHaveBeenCalled()
})

it('rejects changed campaigns, invalid RPC responses and incompatible contract settings', async () => {
  const d = await save()
  const cmd = { id: d.id, command: 'prepare', method: 'deposit', accept: true, consentHash: d.consent }
  for (const data of [{ price: 4 }, { price: null, proxy: true }, { proxy: false, active: false }]) {
    await db.campaign.update({ where: { id: campaign }, data })
    expect((await escrow(member, cmd)).status).toBe(400)
  }
  expect(() => parameters(d, 'unknown', donor, [], d.consent)).toThrow('Action')
  vi.mocked(server.simulateTransaction).mockResolvedValueOnce(simulate(null))
  expect(await snapshot(d)).toBeNull()
  vi.mocked(server.simulateTransaction).mockResolvedValueOnce({} as never)
  await expect(checkSettings(d)).rejects.toThrow('RPC')
  vi.mocked(server.simulateTransaction).mockResolvedValueOnce(simulate({ ...settings(), charity: donor }))
  await expect(checkSettings(d)).rejects.toThrow('CONFIG')
  vi.stubEnv('HAYRA_REVIEWER', admin)
  await expect(checkSettings(d)).rejects.toThrow('CONFIG')
  expect((await escrow(member, cmd)).status).toBe(503)
})

it('preserves the pending plan if simulation rejects insufficient funds', async () => {
  const { id, consent } = await save()
  vi.mocked(server.prepareTransaction).mockRejectedValueOnce(Error('insufficient balance'))
  await expect(
    escrow(member, { id, command: 'prepare', method: 'deposit', accept: true, consentHash: consent }),
  ).rejects.toThrow('insufficient balance')
  expect(await operations(id)).toHaveLength(0)
  expect((await find(id)).state).toBe('pending')
  expect(server.sendTransaction).not.toHaveBeenCalled()
})
