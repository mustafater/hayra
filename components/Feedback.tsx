import { useState } from 'react'
import { columns } from '@/lib/challenges'
type Row = {
  id: string
  name: string
  email: string
  wallet: string
  rating: number
  ease: number
  issues: string
  suggestions: string
  consent: boolean
  status: string
  commit: string | null
}
export function Feedback({
  rows,
  t,
  save,
}: {
  rows: Row[]
  t: (k: string) => string
  save: (b: object) => Promise<void>
}) {
  const [error, set] = useState(false)
  async function upload(file: File) {
    try {
      if (file.size > 2000000) throw Error()
      const { readSheet } = await import('read-excel-file/browser')
      const sheet = await readSheet(file)
      await save({ sheet })
      set(false)
    } catch {
      set(true)
    }
  }
  async function download() {
    try {
      const { default: write } = await import('write-excel-file/browser')
      await write(
        [
          columns,
          ...rows.map((r) => [
            r.name,
            r.email,
            r.wallet,
            r.rating,
            r.ease,
            r.issues,
            r.suggestions,
            r.consent ? 'Yes' : 'No',
          ]),
        ].map((row) => row.map((value) => ({ value: String(value) }))),
      ).toFile('hayra-private.xlsx')
    } catch {
      set(true)
    }
  }
  return (
    <>
      <article>
        <h4>
          {rows.length} · {t('rating')}{' '}
          {rows.length ? (rows.reduce((n, x) => n + x.rating, 0) / rows.length).toFixed(1) : '—'} / 5
        </h4>
        <p>{t('privateSheet')}</p>
        <input
          aria-label={t('feedback')}
          type="file"
          accept=".xlsx"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void upload(f)
            e.target.value = ''
          }}
        />
        <button type="button" disabled={!rows.length} onClick={download}>
          {t('exportSheet')} ↓
        </button>
        {error && <p role="alert">{t('reportError')}</p>}
      </article>
      {rows.map((r) => (
        <article key={r.id + r.status}>
          <h4>
            {r.name} · {r.rating}/5
          </h4>
          <bdi>{r.email}</bdi>
          <p>
            <bdi>{r.wallet}</bdi>
          </p>
          <p>
            {t('ease')} · {r.ease}/5
          </p>
          <p>{r.issues}</p>
          <p>{r.suggestions}</p>
          <p>
            {t('consentPublic')} {r.consent ? '✓' : '×'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save({ id: r.id, ...Object.fromEntries(new FormData(e.currentTarget)) })
            }}
          >
            <select name="status" aria-label={t('feedback')} defaultValue={r.status}>
              {['open', 'verified', 'done'].map((k) => (
                <option key={k} value={k} disabled={k === 'done' && r.status === 'open'}>
                  {t(k)}
                </option>
              ))}
            </select>
            <input
              name="commit"
              type="url"
              placeholder="https://github.com/mustafater/hayra/commit/…"
              defaultValue={r.commit || ''}
            />
            <button>{t('saveProof')}</button>
          </form>
        </article>
      ))}
    </>
  )
}
