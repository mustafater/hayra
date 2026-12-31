'use client'
import { useEffect, useState } from 'react'
import { Navbar } from './Navbar'
import { AdminMenu } from './AdminMenu'
import { useSession } from './use-session'
import { Feedback } from './Feedback'
import { Proofs } from './Proofs'
type Report = {
  stats?: Record<string, string | number>
  series?: { date: string; count: number }[]
  samples?: { id: string; kind: string; status: number; ms: number; created: string }[]
  events?: { id: string; ledger: number; state: string; hash: string; created: string }[]
  reviews?: {rating:number;ease:number;note:string;updated:string}[]
  rows?: Parameters<typeof Feedback>[0]['rows']
  proofs?: Record<string, string>
  participants?: string[]
  allParticipants?: string[]
}
export default function Insights() {
  const s = useSession()
  const { t, section, ready, admin, date } = s
  const [days, range] = useState(30),
    [version, reload] = useState(0)
  const [data, set] = useState<Report>({}),
    [error, failed] = useState(false)
  const url = '/api/admin/insights/' + section
  useEffect(() => {
    if (!ready || !admin) return
    const abort = new AbortController()
    let loading = false
    async function load() {
      if (loading) return
      loading = true
      try {
        const r = await fetch(url + '?days=' + days, { signal: abort.signal })
        if (!r.ok) throw Error()
        set(await r.json())
        failed(false)
      } catch {
        if (!abort.signal.aborted) failed(true)
      } finally {
        loading = false
      }
    }
    void load()
    const live = ['events', 'monitoring', 'metrics'].includes(section)
      ? new EventSource('/api/admin/insights/stream')
      : null
    if (live) live.onmessage = load
    return () => {
      abort.abort()
      live?.close()
    }
  }, [ready, admin, url, section, days, version])
  async function save(body: object) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw Error()
      reload((i) => i + 1)
    } catch {
      failed(true)
    }
  }
  return (
    <>
      <Navbar {...s} />
      <main className="portal">
        <div className="wrap">
          {s.warning}
          {ready && admin && (
            <>
              <AdminMenu {...s} />
              <section className="insights" data-testid="insights">
                <div className="heading">
                  <h3>{t(section)}</h3>
                  {section === 'metrics' && (
                    <select
                      aria-label={t('period')}
                      value={days}
                      onChange={(e) => range(Number(e.target.value))}
                    >
                      {[7, 30, 90].map((n) => (
                        <option key={n} value={n}>
                          {n} {t('period')}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {error && <p role="alert">{t('reportError')}</p>}
                {data.stats && (
                  <div className="tiles">
                    {Object.entries(data.stats).map(([key, value]) => (
                      <article key={key}>
                        <small>{t(key)}</small>
                        <strong dir="ltr">{value}</strong>
                      </article>
                    ))}
                  </div>
                )}
                {data.series && (
                  <article>
                    <h4>{t('transactions')} · UTC</h4>
                    <div className="spark" dir="ltr">
                      {data.series.map((d) => (
                        <i
                          key={d.date}
                          title={d.date + ' · ' + d.count}
                          style={{
                            height:
                              2 + (100 * d.count) / Math.max(1, ...data.series!.map((x) => x.count)),
                          }}
                        />
                      ))}
                    </div>
                    <div className="heading" dir="ltr">
                      {data.series[0].date}
                      <span>{data.series.at(-1)?.date}</span>
                    </div>
                    <p>{t('metricHint')}</p>
                  </article>
                )}
                {data.samples && (
                  <article>
                    <h4>{t('monitoring')} · 24h</h4>
                    {!data.samples.length && t('noSamples')}
                    {data.samples.map((x) => (
                      <div className="line" key={x.id}>
                        <b>{t(x.kind)}</b>
                        <span>{date(x.created)}</span>
                        <bdi>
                          {x.status} · {x.ms} ms
                        </bdi>
                      </div>
                    ))}
                  </article>
                )}
                {data.events && (
                  <article>
                    {!data.events.length && t('noSamples')}
                    {data.events.map((e) => (
                      <a
                        className="line"
                        key={e.id}
                        href={'https://stellar.expert/explorer/testnet/tx/' + e.hash}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <b>
                          #{e.ledger} · {t('escrow_' + e.state)}
                        </b>
                        {date(e.created)} <bdi>{e.hash.slice(0, 12)} ↗</bdi>
                      </a>
                    ))}
                  </article>
                )}
                {data.reviews && <article>
                  <h3>{t('overallRating')} · {data.reviews.length}</h3>
                  {[5,4,3,2,1].map(stars=>{
                    const count=data.reviews!.filter(r=>r.rating===stars).length
                    return <div key={stars}>{stars} ★ <progress value={count} max={data.reviews!.length||1}/> {count}</div>
                  })}
                  {data.reviews.map((r,i)=><details key={i}><summary>{date(r.updated)} · ★ {r.rating}/5 · {t('ease')} {r.ease}/5</summary><p style={{overflowWrap:'anywhere'}}>{r.note}</p></details>)}
                </article>}
                {data.rows && <Feedback rows={data.rows} save={save} t={t} />}
                {data.proofs && (
                  <Proofs
                    security={section === 'security'}
                    t={t}
                    save={save}
                    proofs={data.proofs}
                    allParticipants={data.allParticipants || []}
                    participants={data.participants || []}
                  />
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </>
  )
}
