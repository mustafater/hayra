import type { mailContent } from './mail-content'
import { createHash, randomBytes } from 'node:crypto'
import nodemailer from 'nodemailer'
import { origin } from './origin'

export const gmailHost = 'gmail.googleapis.com'
export const callback = origin + '/api/admin/mail/google/callback'
const sendScope = 'https://www.googleapis.com/auth/gmail.send'
type Client = { clientId: string; clientSecret: string }
type Grant = Client & { refreshToken: string }
export function consentUrl(clientId: string, state: string, verifier: string) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callback,
    response_type: 'code',
    scope: 'openid email ' + sendScope,
    access_type: 'offline',
    prompt: 'select_account consent',
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  })
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + params
}
export function verifier() {
  return randomBytes(48).toString('base64url')
}
async function request(url: string, options: RequestInit) {
  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error('Gmail API')
  return res.json()
}
async function token(client: Client, fields: Record<string, string>) {
  const data = await request('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      ...fields,
    }),
  })
  if (!data.access_token || ((fields.grant_type==='authorization_code'||data.scope) && !data.scope?.split(' ').includes(sendScope)))
    throw Error('Gmail permission')
  return data
}
export async function exchange(
  client: Client,
  code: string,
  codeVerifier: string,
) {
  const data = await token(client, {
    grant_type: 'authorization_code',
    code,
    code_verifier: codeVerifier,
    redirect_uri: callback,
  })
  if (!data.refresh_token) throw Error('Offline consent')
  const profile = await request(
    'https://openidconnect.googleapis.com/v1/userinfo',
    { headers: { authorization: 'Bearer ' + data.access_token } },
  )
  if (
    profile.email_verified !== true ||
    typeof profile.email !== 'string' ||
    !/^[a-z0-9._+-]+@(?:gmail|googlemail)\.com$/i.test(profile.email)
  )
    throw Error('Gmail account')
  return {
    email: profile.email.toLowerCase() as string,
    grant: {
      clientId: client.clientId,
      clientSecret: client.clientSecret,
      refreshToken: data.refresh_token,
    } as Grant,
  }
}
export async function sendGmail(
  grant: Grant,
  from: { name: string; address: string },
  to: string,
  message: ReturnType<typeof mailContent>,
) {
  const data = await token(grant, {
    grant_type: 'refresh_token',
    refresh_token: grant.refreshToken,
  })
  const mime = await nodemailer
    .createTransport({
      streamTransport: true,
      buffer: true,
      newline: 'windows',
    })
    .sendMail({ from, to, ...message })
  const raw = Buffer.from(mime.message as Buffer).toString('base64url')
  const response = await request(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + data.access_token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    },
  )
  if (!response.id) throw Error('Delivery unconfirmed')
}
