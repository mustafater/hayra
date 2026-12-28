'use client'
import { useEffect, useState } from 'react'
import { Button } from './ui/button'
import { useLanguage } from './use-language'
import { translate } from '../lib/i18n'

export function GmailConnect({
  connected,
  apiOnly,
}: {
  connected?: string
  apiOnly: boolean
}) {
  const lang = useLanguage()
  const t = (key: string) => translate(lang, key)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [redirect, setRedirect] = useState('')
  useEffect(() => {
    setRedirect(location.origin + '/api/admin/mail/google/callback')
    const result = new URLSearchParams(location.search).get('gmail')
    if (result === 'error') setError('gmailFailed')
    if (result) history.replaceState(history.state, '', location.pathname)
  }, [])
  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/mail/google/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: String(fields.get('clientId')).trim(),
          clientSecret: String(fields.get('clientSecret')).trim(),
          lang,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || 'gmailFailed')
        return
      }
      form.reset()
      location.assign(data.url)
    } catch {
      setError('gmailFailed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      {connected && (
        <p role="status">
          ✓ Gmail API · <bdi>{connected}</bdi>
        </p>
      )}
      {apiOnly && !connected && <p>{t('gmailRender')}</p>}
      {error && <p role="alert">{t(error)}</p>}
      <details open={apiOnly && !connected}>
        <summary>{t('gmailConnect')}</summary>
        <p>
          <a
            href="https://console.cloud.google.com/apis/library/gmail.googleapis.com"
            target="_blank"
            rel="noreferrer"
          >
            1. Gmail API ↗
          </a>{' '}
          ·{' '}
          <a
            href="https://console.cloud.google.com/auth/clients"
            target="_blank"
            rel="noreferrer"
          >
            2. Google OAuth ↗
          </a>
        </p>
        <p>{t('gmailSetup')}</p>
        <input
          dir="ltr"
          readOnly
          aria-label="Redirect URI"
          value={redirect}
          onFocus={(e) => e.currentTarget.select()}
        />
        <form onSubmit={connect} autoComplete="off">
          <label>
            Client ID
            <input name="clientId" dir="ltr" required maxLength={256} />
          </label>
          <label>
            Client Secret
            <input
              name="clientSecret"
              dir="ltr"
              type="password"
              autoComplete="new-password"
              required
              maxLength={256}
            />
          </label>
          <Button disabled={busy} type="submit">
            {t('gmailConnect')}
          </Button>
        </form>
      </details>
    </div>
  )
}
