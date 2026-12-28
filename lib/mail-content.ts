import { locale, translate } from './i18n'
import { origin } from './origin'

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

export function mailContent(purpose: string, value?: string, language = 'tr') {
  const lang = locale(language)
  const t = (key: string) => translate(lang, key)
  const rtl = lang === 'ar'
  const base = origin + '/' + lang
  const otp = purpose === 'verify' || purpose === 'reset'
  if (otp && !/^\d{6}$/.test(value ?? '')) throw Error('Invalid OTP')
  const title = t('mail.' + purpose)
  const subject = 'HAYRA – ' + title
  const intro = purpose === 'escrow' ? t(value || 'escrow_unknown')
    : purpose === 'test' ? t('HAYRA posta ayarlarından gönderilen test iletisidir.')
    : t('mail.' + purpose + 'Intro')
  const advice = t('Kod 10 dakika geçerlidir. İşlemi başlattığınız tarayıcıda girin. Kimseyle paylaşmayın. Bu işlemi siz başlatmadıysanız iletiyi dikkate almayın.')
  const links = [
    ...(purpose === 'escrow' ? [[t('Helal Bağış'), base + '/halal']] : []),
    [t('legal.privacy'), base + '/privacy'],
    [t('help.title'), base + '/help']
  ]
  const text = [
    subject, intro, ...(otp ? [t('Doğrulama kodunuz: ') + value, advice] : []),
    ...links.map(([label, url]) => label + ' · ' + url), '© HAYRA'
  ].join('\n\n')
  const code = otp ? `<div dir="ltr" style="margin:24px 0;background:#e8f5ee;color:#074c3d;border:1px solid #beded0;border-radius:14px;padding:16px 0;font:bold 30px/1.4 monospace;letter-spacing:5px">${value}</div>
    <p style="font-size:15px;color:#415e55;margin:0">${escapeHtml(advice)}</p>` : ''
  const html = `<!doctype html>
<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#f8f6ed;color:#103e35;font:16px/1.6 Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffefa;border-radius:20px;border-top:4px solid #bf933c">
<tr><td align="center" style="padding:30px 20px 26px">
<div dir="ltr" style="font-size:23px;font-weight:bold;letter-spacing:3px"><img src="cid:mark@hayra" width="40" height="40" alt="" style="vertical-align:middle"> HAYRA</div>
<div style="font-size:14px;color:#52695e">${escapeHtml(t('Bir niyet, bin iyilik.'))}</div>
<h1 style="font-size:24px;line-height:1.35;margin:26px 0 12px">${escapeHtml(title)}</h1>
<p style="margin:0">${escapeHtml(intro)}</p>${code}</td></tr>
<tr><td align="center" style="padding:18px 12px;border-top:1px solid #e4e7dd;font-size:14px">
${links.map(([label,url]) => `<a style="color:#066451;display:inline-block;padding:6px" href="${escapeHtml(url)}">${escapeHtml(label)}</a>`).join(' · ')}
<div dir="ltr" style="color:#52695e;margin-top:8px">© HAYRA</div></td></tr></table>
</td></tr></table></body></html>`
  return { subject, text, html, attachments: [
    { filename: 'hayra.png', path: 'public/hayra-mail.png', cid: 'mark@hayra' }
  ] }
}
