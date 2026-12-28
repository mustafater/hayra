import { randomBytes } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { googleMail } from '@/services/google-mail'
export const POST = (req: NextRequest) => googleMail(req, false)

// A cross-site redirect omits the Strict admin cookie. Finish in a same-origin POST.
export function GET() {
  const nonce = randomBytes(24).toString('base64')
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>HAYRA · Gmail</title>
 <p>HAYRA · Gmail…</p><script nonce="${nonce}">
 const params=new URLSearchParams(location.search)
 history.replaceState(null,'',location.pathname)
 const fallback='/tr/admin/mail?gmail=error'
 fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({state:params.get('state'),code:params.get('code')})})
 .then(r=>r.json()).then(r=>location.replace(r.path||fallback)).catch(()=>location.replace(fallback))
 </script>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
      },
    },
  )
}
