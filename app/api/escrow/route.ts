import { acceptsOrigin } from '../../../lib/origin'
import { NextRequest } from 'next/server'
import { context, fail } from '../../../lib/accounts'
import { locale } from '../../../lib/i18n'
import { escrow } from '../../../services/escrow'
export async function POST(req: NextRequest) {
  if (
    !acceptsOrigin(req.headers.get('origin')) ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return fail('Geçersiz kaynak', 403)
  try {
    const ctx = await context(req)
    if (!ctx.user && !ctx.adminWallet) return fail('Üyelik ve giriş gerekli.', 401)
    const raw = await req.text()
    if (raw.length > (ctx.adminWallet ? 2900000 : 40000)) return fail('İstek çok büyük')
    return await escrow(ctx, { ...JSON.parse(raw), lang: locale(req.headers.get('x-hayra-language')) })
  } catch {
    return fail('Zincir durumunu sorgulayın.', 503)
  }
}
