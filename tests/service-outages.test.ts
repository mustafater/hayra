import { afterEach, expect, it, vi } from 'vitest'
import { exchange, sendGmail } from '../lib/gmail'
import { mailContent } from '../lib/mail-content'
import { mailKey, manageMail } from '../lib/mail'
import { db } from '../lib/accounts'
import { probe } from '../services/monitoring'
import { GET as health } from '../app/api/health/route'

const client = { clientId: 'qa.invalid', clientSecret: 'fixture' }
const token = { access_token: 'test', scope: 'https://www.googleapis.com/auth/gmail.send' }
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('requires send permission, offline consent and a verified Gmail sender', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  const connect = () => exchange(client, 'code', 'verifier')
  fetchMock.mockResolvedValueOnce(Response.json({ ...token, scope: 'openid' }))
  await expect(connect()).rejects.toThrow('Gmail permission')
  fetchMock.mockResolvedValueOnce(Response.json(token))
  await expect(connect()).rejects.toThrow('Offline consent')
  for (const profile of [{ email_verified: false }, { email_verified: true, email: 'qa@example.invalid' }]) {
    fetchMock
      .mockResolvedValueOnce(Response.json({ ...token, refresh_token: 'test' }))
      .mockResolvedValueOnce(Response.json(profile))
    await expect(connect()).rejects.toThrow('Gmail account')
  }
})

it('does not claim delivery without a Gmail message id', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json(token))
    .mockResolvedValueOnce(Response.json({}))
  vi.stubGlobal('fetch', fetchMock)
  await expect(
    sendGmail(
      { ...client, refreshToken: 'fixture' },
      { name: 'QA', address: 'qa@example.invalid' },
      'receiver@example.invalid',
      mailContent('test'),
    ),
  ).rejects.toThrow('Delivery unconfirmed')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('blocks incomplete OTP messages and unusable mail configurations', async () => {
  expect(() => mailContent('reset')).toThrow('Invalid OTP')
  vi.stubEnv('MAIL_KEY', undefined)
  expect(() => mailKey()).toThrow('MAIL_KEY')
  vi.spyOn(db.mailConfig, 'findUnique').mockResolvedValue(null)
  expect(await manageMail(db, { action: 'mailTest' })).toEqual({ error: 'Önce Gmail ayarlarını kaydedin.' })
  expect(await manageMail(db, { action: 'mailSave' })).toHaveProperty('error')
  vi.stubEnv('HAYRA_DEMO_KEY', 'fixture')
  expect(await manageMail(db, { action: 'mailSave' })).toEqual({ error: 'gmailRender' })
})

it('reports database and Testnet outages independently without exposing diagnostics', async () => {
  vi.stubEnv('HAYRA_ESCROW_ID', '')
  vi.stubEnv('HAYRA_ESCROW_V2_ID', '')
  vi.spyOn(db.campaign, 'findFirst').mockRejectedValue(Error('internal details'))
  const response = await health()
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({ ok: false })
  vi.spyOn(db, '$queryRaw').mockRejectedValue(Error('offline'))
  const samples = vi.spyOn(db.healthSample, 'create').mockResolvedValue({} as never)
  vi.spyOn(db.healthSample, 'deleteMany').mockResolvedValue({ count: 0 })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url.includes('horizon')
        ? new Response(null, { status: 504 })
        : Response.json({ result: { status: 'unhealthy' } }),
    ),
  )
  await probe()
  for (const kind of ['PostgreSQL', 'Horizon', 'RPC']) {
    expect(samples).toHaveBeenCalledWith({ data: { kind, status: 503, ms: expect.any(Number) } })
  }
})
