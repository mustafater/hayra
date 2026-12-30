import { acceptsOrigin } from '../lib/origin'
import type { NextRequest } from 'next/server'
import {
  context,
  db,
  digest,
  fail,
  json,
  random,
} from '../lib/accounts'
import { locale } from '../lib/i18n'
import { consentUrl, exchange, gmailHost, verifier } from '../lib/gmail'
import { seal, open } from '../lib/mail'

const kind = 'mail-oauth'
export async function googleMail(req: NextRequest, start: boolean) {
  if (
    !acceptsOrigin(req.headers.get('origin')) ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return fail('Geçersiz kaynak', 403)
  try {
    const ctx = await context(req)
    if (!ctx.admin) return fail('Yetki gerekli.', 403)
    const session = digest(req.cookies.get('hayra-admin')!.value)
    const raw = await req.text()
    if (raw.length > 8192) return fail('İstek çok büyük')
    const body = JSON.parse(raw)
    if (start) {
      const { clientId, clientSecret } = body
      if (
        typeof clientId !== 'string' ||
        !/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId) ||
        typeof clientSecret !== 'string' ||
        !/^[\w-]{12,256}$/.test(clientSecret)
      )
        return fail('gmailCredentials')
      const state = random(),
        id = digest(state),
        pkce = verifier()
      const encrypted = seal(
        JSON.stringify({
          clientId,
          clientSecret,
          pkce,
          lang: locale(body.lang),
        }),
        kind + id,
      )
      await db.$transaction([
        db.token.deleteMany({
          where: {
            kind,
            OR: [{ wallet: session }, { expires: { lte: new Date() } }],
          },
        }),
        db.token.create({
          data: {
            id,
            kind,
            wallet: session,
            expires: new Date(Date.now() + 600000),
            payload: { encrypted },
          },
        }),
      ])
      return json({ url: consentUrl(clientId, state, pkce) })
    }
    if (typeof body.state !== 'string' || !/^[a-f0-9]{48}$/.test(body.state))
      return fail('gmailFailed')
    const id = digest(body.state)
    const pending = await db.token.findFirst({
      where: { id, kind, wallet: session, expires: { gt: new Date() } },
    })
    if (
      !pending ||
      !(
        await db.token.deleteMany({
          where: { id, kind, wallet: session, expires: { gt: new Date() } },
        })
      ).count
    )
      return fail('gmailFailed')
    const { encrypted } = pending.payload as { encrypted: string }
    const data = JSON.parse(open({ email: kind + id, encrypted }))
    const path = '/' + locale(data.lang) + '/admin/mail?gmail='
    if (typeof body.code !== 'string' || !body.code)
      return json({ path: path + 'error' })
    try {
      const { email, grant } = await exchange(data, body.code, data.pkce)
      if (!(await context(req)).admin) return fail('Yetki gerekli.', 403)
      const config = {
        name: 'HAYRA',
        email,
        host: gmailHost,
        port: 443,
        encrypted: seal(JSON.stringify(grant), gmailHost + email),
      }
      await db.mailConfig.upsert({
        where: { id: 1 },
        create: { id: 1, ...config },
        update: config,
      })
      return json({ path: path + 'ok' })
    } catch {
      return json({ path: path + 'error' })
    }
  } catch {
    return fail('gmailFailed', 503)
  }
}
