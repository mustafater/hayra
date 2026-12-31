import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { Keypair, Networks, Transaction } from '@stellar/stellar-sdk'
import { auth, sessionContext, db, origin, digest, random, walletLogin } from '../lib/accounts'
import { adminAuth } from '../services/admin-auth'
import { wallet } from '../services/wallet'

const verify = vi.hoisted(() => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'qa.invalid')
  return vi.fn()
})
vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    verifyIdToken = verify
  },
}))
const key = Keypair.random(),
  address = key.publicKey()
const email = random() + '@example.invalid',
  other = random() + '@example.invalid'
const id = random(),
  sub = random()
const req = () => new NextRequest(origin + '/api', { headers: { origin } })
type Session = Awaited<ReturnType<typeof sessionContext>>
let guest: Session
async function loginRequest(ctx: Session = guest, patch: object = {}, validCookie = true) {
  const request = req()
  const challenge = await auth(request, { action: 'googleNonce' }, ctx)
  const { nonce } = await challenge!.json()
  if (validCookie) request.cookies.set('googleProof', challenge!.cookies.get('googleProof')!.value)
  verify.mockResolvedValueOnce({ getPayload: () => ({ nonce, sub, email, email_verified: true, ...patch }) })
  return (await auth(request, { action: 'google', credential: 'demo' }, ctx))!
}
beforeAll(async () => {
  if (!process.env.HAYRA_TEST_ADMIN_SECRET || process.env.LOCAL_MAIL !== '1') throw Error('QA only')
  guest = await sessionContext()
  await db.member.create({ data: { id, email, name: 'QA', wallets: { create: { address } } } })
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  vi.unstubAllEnvs()
  if (!process.env.HAYRA_TEST_ADMIN_SECRET) return
  await db.token.deleteMany({
    where: {
      OR: [
        { member: { email: { in: [email, other] } } },
        { wallet: { in: [address, digest('password' + other)] } },
      ],
    },
  })
  await db.linkedWallet.deleteMany({ where: { address } })
  await db.member.deleteMany({ where: { email: { in: [email, other] } } })
})

it('rejects Google tokens with missing claims, mismatched browser state or invalid signatures', async () => {
  verify.mockRejectedValueOnce(Error('invalid token'))
  expect((await auth(req(), { action: 'google' }, guest))?.status).toBe(401)
  for (const patch of [
    { email_verified: false },
    { email: '' },
    { sub: '' },
    { nonce: '' },
    { nonce: random() },
  ]) {
    expect((await loginRequest(guest, patch)).status).toBe(401)
  }
  expect((await loginRequest(guest, {}, false)).status).toBe(401)
  expect((await loginRequest()).status).toBe(409)
  expect(await db.member.findUnique({ where: { google: sub } })).toBeNull()
})

it('links only the matching Google identity, blocks suspended accounts and issues a member cookie', async () => {
  const user = await db.member.findUniqueOrThrow({ where: { id }, include: { wallets: true } })
  const ctx = { ...guest, user, addresses: [address] }
  expect((await loginRequest(ctx, { email: other })).status).toBe(400)
  expect((await loginRequest({ ...ctx, user: { ...user, google: random() } })).status).toBe(400)
  expect((await loginRequest(ctx)).status).toBe(200)
  expect((await loginRequest({ ...ctx, user: { ...user, id: random() } })).status).toBe(400)
  const login = await loginRequest()
  expect((await sessionContext(login.cookies.get('hayra')!.value)).user?.id).toBe(id)
  await db.member.update({ where: { id }, data: { suspended: true } })
  try {
    expect((await loginRequest()).status).toBe(403)
    expect((await walletLogin(address, guest, null)).status).toBe(403)
  } finally {
    await db.member.update({ where: { id }, data: { suspended: false, google: null } })
  }
  expect((await auth(req(), { action: 'primary', address }, ctx))?.status).toBe(200)
  expect((await db.member.findUniqueOrThrow({ where: { id } })).primary).toBe(address)
})

it('rejects account takeover and rate limits passwords even for unknown accounts', async () => {
  const invalid: Record<string, string>[] = [
    { action: 'signup', email: 'bad' },
    { action: 'signup', email: other, enroll: 'expired' },
    { action: 'signup', email: other, first: 'QA' },
    { action: 'signup', email: other, first: 'A', last: 'B', password: 'short' },
    { action: 'reset', password: 'short' },
    { action: 'verify', purpose: 'invalid' },
  ]
  for (const input of invalid) expect((await auth(req(), input, guest))?.status).toBe(400)
  expect((await auth(req(), { action: 'signup', email }, guest))?.status).toBe(409)
  const body = { action: 'password', email: other }
  expect((await auth(req(), body, guest))?.status).toBe(401)
  await db.token.createMany({
    data: Array.from({ length: 9 }, () => ({
      id: random(),
      wallet: digest('password' + other),
      kind: 'rate',
      expires: new Date(Date.now() + 60000),
    })),
  })
  expect((await auth(req(), body, guest))?.status).toBe(429)
})

it('creates a new verified Google member with a fallback name when no name is provided', async () => {
  const login = await loginRequest(guest, { email: other, sub: random() })
  expect((await sessionContext(login.cookies.get('hayra')!.value)).user?.name).toBe(other)
})

it('enforces wallet challenge limits, session binding, expiration and single use', async () => {
  const challenge = { action: 'challenge', address }
  expect((await wallet(req(), { ...challenge, address: 'bad' }, guest)).status).toBe(400)
  expect((await walletLogin(address, guest, id)).status).toBe(401)
  const user = await db.member.findUniqueOrThrow({ where: { id }, include: { wallets: true } })
  const stranger = { ...guest, user: { ...user, id: random() } }
  expect((await walletLogin(address, stranger, stranger.user.id)).status).toBe(409)
  const tx = new Transaction((await (await wallet(req(), challenge, guest)).json()).xdr, Networks.TESTNET)
  const submit = () => wallet(req(), { action: 'login', xdr: tx.toXDR() }, guest)
  expect((await submit()).status).toBe(401)
  tx.sign(key)
  expect((await submit()).status).toBe(200)
  expect((await submit()).status).toBe(401)
  const stale = new Transaction((await (await wallet(req(), challenge, guest)).json()).xdr, Networks.TESTNET)
  stale.sign(key)
  await db.token.update({ where: { id: stale.hash().toString('hex') }, data: { expires: new Date(0) } })
  expect((await wallet(req(), { action: 'login', xdr: stale.toXDR() }, guest)).status).toBe(401)
  await db.token.createMany({
    data: Array.from({ length: 8 }, () => ({
      id: random(),
      wallet: address,
      kind: 'login',
      expires: new Date(Date.now() + 60000),
    })),
  })
  expect((await wallet(req(), challenge, guest)).status).toBe(429)
  expect((await wallet(req(), { action: 'unknown' }, guest)).status).toBe(400)
})

it('refuses missing origins, unknown admin commands and missing admin configuration', async () => {
  expect((await adminAuth(new NextRequest(origin), {})).status).toBe(403)
  expect((await adminAuth(req(), {})).status).toBe(400)
  const original = process.env.ADMIN_WALLET
  try {
    vi.stubEnv('ADMIN_WALLET', undefined)
    expect((await adminAuth(req(), { action: 'adminChallenge', address })).status).toBe(503)
  } finally {
    vi.stubEnv('ADMIN_WALLET', original)
  }
})

it('does not consume a valid challenge for a malformed OTP', async () => {
  const request = req(),
    secret = random()
  const challengeId = digest(secret)
  request.cookies.set('otp-verify', secret)
  await db.token.create({
    data: { id: challengeId, kind: 'otp-verify', wallet: email, expires: new Date(Date.now() + 60000) },
  })
  try {
    for (const code of ['12345', '12345a', '1234567']) {
      const result = await auth(request, { action: 'verify', purpose: 'verify', code }, guest)
      expect(result?.status).toBe(400)
      expect(await result?.json()).toMatchObject({ error: '6 rakam girin.' })
    }
    expect((await db.token.findUniqueOrThrow({ where: { id: challengeId } })).attempts).toBe(0)
  } finally {
    await db.token.deleteMany({ where: { id: challengeId } })
  }
})
