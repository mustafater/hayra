import { acceptsOrigin } from '../lib/origin'
import { measure } from './monitoring'
import { NextRequest } from 'next/server'
import { context, origin, fail, db, json } from '../lib/accounts'
import { locale } from '../lib/i18n'
import { auth } from './auth'
import { admin } from './admin'
import { wallet } from './wallet'
import { donations } from './donations'
import { campaigns } from './campaigns'
import { mail } from './mail'
import { adminAuth } from './admin-auth'
import { paths } from '../lib/endpoints'

export function endpoint(fixed?: string) {
  return async function dispatch(req: NextRequest) {
    return measure(async () => {
      if (
        req.method !== 'GET' &&
        (!acceptsOrigin(req.headers.get('origin')) ||
          !req.headers.get('content-type')?.startsWith('application/json'))
      )
        return fail('Geçersiz kaynak', 403)
      try {
        const raw = req.method === 'GET' ? '{}' : await req.text()
        if (raw.length > 16000) return fail('İstek çok büyük')
        const body = JSON.parse(raw)
        const action = fixed ?? body.action
        if (typeof action !== 'string' || !Object.hasOwn(paths, action)) return fail('Geçersiz istek')
        const lang = locale(req.headers.get('x-hayra-language') || body.lang)
        const b = { ...body, action, lang }
        if (['adminChallenge', 'adminLogin', 'adminLogout'].includes(action)) {
          if (req.method !== 'POST') return fail('Geçersiz istek', 405)
          return await adminAuth(req, b)
        }
        const ctx = await context(req)
        if (action === 'locale') {
          if (ctx.user) await db.member.update({ where: { id: ctx.user.id }, data: { locale: lang } })
          const res = json({ ok: true })
          res.cookies.set('language', lang, {
            sameSite: 'lax',
            path: '/',
            maxAge: 31536000,
            httpOnly: true,
            secure: origin.startsWith('https:'),
          })
          return res
        }
        if (action === 'home' || action === 'campaign') return await campaigns(req, b, ctx)
        if (action.startsWith('mail')) return await mail(req, b, ctx)
        if (['challenge', 'login'].includes(action)) return await wallet(req, b, ctx)
        if (['mine', 'access', 'prepare', 'submit', 'check'].includes(action))
          return await donations(req, b, ctx)
        if (paths[action].startsWith('admin/')) return await admin(req, b, ctx)
        return (await auth(req, b, ctx)) ?? fail('Geçersiz istek')
      } catch {
        return fail('İşlem tamamlanamadı. Testnet hesaplarını ve sunucu bağlantısını kontrol edin.', 503)
      }
    })
  }
}
