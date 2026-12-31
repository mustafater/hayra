import { it, beforeAll, afterAll, afterEach, vi, expect } from 'vitest'
import { NextRequest } from 'next/server'
import { Account, Horizon, Keypair } from '@stellar/stellar-sdk'
import { admin } from '../services/admin'
import { sessionContext, db, random, origin } from '../lib/accounts'
import { consent } from '../lib/domain.mjs'

const address = () => Keypair.random().publicKey()
const actor = address(),
  recipient = address(),
  donor = address(),
  campaign = random(),
  owner = random()
const request = new NextRequest(origin + '/api')
type Session = Awaited<ReturnType<typeof sessionContext>>
const staff = { adminWallet: actor } as Session
const member = { user: { id: owner }, profile: { primary: donor }, addresses: [donor] } as Session
const manage = (action: string, params = {}) => admin(request, { action, ...params }, staff)
let donations: typeof import('../services/donations').donations
const pay = (action: string, params = {}, ctx = member) => donations(request, { action, ...params }, ctx)
const create = (patch = {}) =>
  db.donation.create({
    data: {
      id: random(),
      memberId: owner,
      wallet: donor,
      title: 'QA',
      campaign,
      recipient,
      amount: '1.0000000',
      count: 1,
      consent,
      hash: random(),
      stage: 0,
      expires: new Date(Date.now() + 60000),
      ...patch,
    },
  })
beforeAll(async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET || process.env.LOCAL_MAIL !== '1') throw Error('QA only')
  vi.stubEnv('STELLAR_RECIPIENT', recipient)
  donations = (await import('../services/donations')).donations
  await db.campaign.create({ data: { id: campaign, title: 'QA', description: 'QA', price: 1, proxy: true } })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})
afterAll(async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET) return
  await db.donation.deleteMany({ where: { campaign } })
  await db.campaign.deleteMany({ where: { id: campaign } })
})

it('validates a proxy donation before building the transaction and preserves the consent language', async () => {
  const load = vi
    .spyOn(Horizon.Server.prototype, 'loadAccount')
    .mockImplementation(async (a) => new Account(a, '1') as never)
  const submit = vi.spyOn(Horizon.Server.prototype, 'submitTransaction').mockRejectedValue(Error('offline'))
  const input = { id: campaign, lang: 'tr', consent: true, name: 'QA', expected: '1.0000000' }
  expect((await pay('prepare', input, { ...member, addresses: [] })).status).toBe(400)
  expect((await pay('prepare')).status).toBe(400)
  vi.stubEnv('ADMIN_WALLET', recipient)
  expect((await pay('prepare', input)).status).toBe(400)
  expect((await pay('submit', { id: random() })).status).toBe(503)
  expect(load).not.toHaveBeenCalled()
  vi.stubEnv('ADMIN_WALLET', actor)
  const response = await pay('prepare', input)
  expect(response.status).toBe(200)
  const { id } = await response.json()
  expect(await db.donation.findUniqueOrThrow({ where: { id } })).toMatchObject({
    consent,
    consentLocale: 'tr',
    stage: -1,
  })
  expect(submit).not.toHaveBeenCalled()
})

it('rejects unknown, historical and redirected submissions before contacting Horizon', async () => {
  const submit = vi.spyOn(Horizon.Server.prototype, 'submitTransaction').mockRejectedValue(Error('offline'))
  expect((await pay('submit')).status).toBe(400)
  expect((await pay('check', { id: random() })).status).toBe(400)
  expect((await pay('access', { id: random() })).status).toBe(403)
  expect((await pay('unknown')).status).toBe(400)
  const legacy = await create({ memberId: null, stage: -1 })
  expect((await pay('submit', { id: legacy.id })).status).toBe(403)
  const redirected = await create({ stage: -1, recipient: address() })
  expect((await pay('submit', { id: redirected.id })).status).toBe(400)
  expect(submit).not.toHaveBeenCalled()
})

it('keeps unconfirmed payments out of the admin list and rejects invalid stage changes', async () => {
  expect((await manage('unknown')).status).toBe(400)
  expect((await manage('advance')).status).toBe(400)
  const unpaid = await create({ stage: -1 })
  const plain = await create({ consent: null })
  const complete = await create({ stage: 4 })
  const { rows } = await (await manage('donations')).json()
  const ids = rows.map((r: { id: string }) => r.id)
  expect(ids).toContain(complete.id)
  expect(ids).not.toContain(unpaid.id)
  expect((await (await manage('members')).json()).requests).toEqual([])
  for (const { id, stage } of [unpaid, plain, complete, { id: complete.id, stage: 0 }]) {
    expect((await manage('advance', { id, stage })).status).toBe(400)
  }
})

it('advances only once when two admins see the same stage and keeps the history private', async () => {
  const { id } = await create({ history: {} })
  const show = async () => (await (await pay('mine')).json()).find((r: { id: string }) => r.id === id)
  expect((await show()).history).toEqual([])
  const first = await db.donation.findUniqueOrThrow({ where: { id } })
  // Both reads see the same snapshot. The actual conditional writes run against Postgres.
  vi.spyOn(db.donation, 'findUnique').mockResolvedValueOnce(first).mockResolvedValueOnce(first)
  const responses = await Promise.all([0, 1].map(() => manage('advance', { id, stage: 0 })))
  expect(responses.map((r) => r.status).sort()).toEqual([200, 400])
  expect((await manage('advance', { id, stage: 1 })).status).toBe(200)
  const saved = await db.donation.findUniqueOrThrow({ where: { id } })
  expect(saved.history).toMatchObject([
    { stage: 1, actor },
    { stage: 2, actor },
  ])
  expect((await show()).history).toEqual([1, 2].map((stage) => ({ stage, date: expect.any(String) })))
})
