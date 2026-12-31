'use client'
import { CertificateLinks } from './Certificate'
import { useEffect, useState } from 'react'
import { Navbar } from './Navbar'
import { AdminMenu } from './AdminMenu'
import { Button } from './ui/button'
import { useSession, short, link, type Session } from './use-session'
import { allocate, relations, xlm, type Relative, type Allocation } from '@/lib/shares'
import { quote, consent } from '@/lib/domain.mjs'

type Row = {
  id: string
  owner: boolean
  review: boolean
  state: string
  amount: string
  donor: string
  campaign: string
  title: string
  name: string | null
  count: number
  proxy: string | null
  terms: string
  expert: boolean
  consent: string
  family: Allocation[]
  due: string | null
  expires: string | null
  appeal: string | null
  dual: boolean
  proof: string | null
  documents: { action: string; hash: string }[]
  notices: { message: string; created: string }[]
  history: { action: string; hash: string; status: string; actor: string; created: string }[]
}
type Listing = { configured: boolean; rows: Row[] }
type Task = (command: string, data?: object) => Promise<void>
const blank = (): Relative => ({ name: '', relation: 'daughter', email: '', address: '', units: 1 })
function Family({
  s,
  people,
  set,
  expert,
}: {
  s: Session
  people: Relative[]
  set: (p: Relative[]) => void
  expert: boolean
}) {
  const { t } = s
  return (
    <>
      {people.map((person, i) => {
        const change = (fields: Partial<Relative>) =>
          set(people.map((p, j) => (i === j ? { ...p, ...fields } : p)))
        return (
          <fieldset key={i}>
            <legend>
              {t('Aile bireyi')} {i + 1}
            </legend>
            <div className="familyGrid">
              <label>
                {t('Ad soyad')}
                <input
                  required
                  maxLength={100}
                  value={person.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <label>
                {t('Yakınlık')}
                <select
                  value={person.relation}
                  onChange={(e) => change({ relation: e.target.value as Relative['relation'] })}
                >
                  {relations.map((role) => (
                    <option key={role} value={role}>
                      {t('family_' + role)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('E-posta')}
                <input
                  type="email"
                  maxLength={254}
                  value={person.email}
                  onChange={(e) => change({ email: e.target.value })}
                />
              </label>
              {expert && (
                <label>
                  {t('Hisse')}
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={person.units}
                    onChange={(e) => change({ units: Number(e.target.value) })}
                  />
                </label>
              )}
            </div>
            <label>
              {t('Cüzdan adresi')}
              <input
                dir="ltr"
                required
                placeholder="G…"
                pattern="G[A-Z2-7]{55}"
                value={person.address}
                onChange={(e) => change({ address: e.target.value.trim() })}
              />
            </label>
            {people.length > 1 && (
              <button
                className="hash"
                type="button"
                onClick={() => set(people.filter((_, j) => j !== i))}
              >
                {t('Kaldır')}
              </button>
            )}
          </fieldset>
        )
      })}
      {people.length < 12 && (
        <button className="hash" type="button" onClick={() => set([...people, blank()])}>
          + {t('Aile bireyi')}
        </button>
      )}
    </>
  )
}
function Shares({ s, plan }: { s: Session; plan: Allocation[] }) {
  const total = plan.reduce((sum, p) => sum + p.units, 0)
  return (
    <div>
      {plan.map((p, i) => (
        <div className="line" key={i}>
          <span>
            {p.name} · {s.t('family_' + p.relation)} <bdi>{p.address}</bdi>
          </span>
          <bdi>
            {p.units}/{total} · {xlm(BigInt(p.stroops))} XLM
          </bdi>
        </div>
      ))}
    </div>
  )
}
function NewDonation({ s, run }: { s: Session; run: Task }) {
  const { t, home, busy } = s
  const campaigns = home.campaigns.filter((c) => c.active)
  const [id, choose] = useState(() => new URLSearchParams(location.search).get('campaign'))
  const c = campaigns.find((x) => x.id === id) || campaigns[0]
  const [amount, setAmount] = useState('10'),
    [count, setCount] = useState(1),
    [name, setName] = useState('')
  const [proxy, setProxy] = useState(false),
    [expert, setExpert] = useState(false)
  const [people, set] = useState([blank()]),
    [accept, agree] = useState(false)
  const input = { campaign: c?.id, amount, name, count, consent: proxy, expert, family: people }
  let expected = '',
    plan: Allocation[] = [],
    error = ''
  try {
    if (c) {
      expected = quote(c, input).amount
      plan = allocate(people, expected, expert)
    }
  } catch (e) {
    error = (e as Error).message
  }
  if (!c) return null

  return (
    <article>
      <form
        onChange={(e) => {
          if (!(e.target instanceof HTMLInputElement) || e.target.name !== 'accept') agree(false)
        }}
        onSubmit={(e) => {
          e.preventDefault()
          void s.task(async () => {
            await run('save', { ...input, expected, accept })
            agree(false)
            set([blank()])
            setName('')
            setProxy(false)
          })
        }}
      >
        <div className="familyGrid">
          <label>
            {t('Kampanya')}
            <select
              value={c.id}
              onChange={(e) => {
                choose(e.target.value)
                setCount(1)
                setProxy(false)
                setName('')
              }}
            >
              {campaigns.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          {c.price ? (
            <b>{c.price * count} XLM</b>
          ) : (
            <label>
              {t('Bağış tutarı (XLM)')}
              <input
                required
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          {c.shares && (
            <label>
              {t('Hisse sayısı')}
              <input
                type="number"
                min={1}
                max={7}
                value={count}
                onChange={(e) => setCount(+e.target.value)}
              />
            </label>
          )}
        </div>
        {c.proxy && (
          <>
            <label>
              {t('Adına kesim yapılacak kişi')}
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              <input
                required
                type="checkbox"
                checked={proxy}
                onChange={(e) => setProxy(e.target.checked)}
              />
              {t(consent)}
            </label>
          </>
        )}
        <h3>{t('Aile ve paylar')}</h3>
        <p>{t('familyRules')}</p>
        <label>
          <input type="checkbox" checked={expert} onChange={(e) => setExpert(e.target.checked)} />
          {t('Uzman payları')}
        </label>
        <Family
          s={s}
          people={people}
          set={(next) => {
            set(next)
            agree(false)
          }}
          expert={expert}
        />
        {error ? <p>{t(error)}</p> : <Shares s={s} plan={plan} />}
        <p>{t('escrowTerms')}</p>
        <label>
          <input
            type="checkbox"
            name="accept"
            required
            checked={accept}
            onChange={(e) => agree(e.target.checked)}
          />
          {t('escrowConsent')}
        </label>
        {home.wallet ? (
          <Button disabled={busy || !accept || !!error}>{t('Planı kaydet')}</Button>
        ) : (
          <Button type="button" disabled={busy} onClick={() => s.task(s.connect)}>
            {t('Cüzdan bağla')}
          </Button>
        )}
      </form>
    </article>
  )
}
function RecordView({
  s,
  d,
  admin,
  run,
  configured,
}: {
  s: Session
  d: Row
  admin: boolean
  run: Task
  configured: boolean
}) {
  const { t, api, busy, date } = s
  const [pdf, file] = useState<File>(),
    [checked, confirm] = useState(false),
    [edit, toggle] = useState(false)
  const [people, set] = useState<Relative[]>(d.family)
  const [now, setNow] = useState(Date.now)
  const release = d.history.find(h => h.action === 'confirm_completion' && h.status === 'SUCCESS')
  const held = d.state === 'held',
    owner = d.owner && !admin
  const due = Number(new Date(d.due || 0)),
    expires = Number(new Date(d.expires || 0))
  useEffect(() => {
    if (!held && d.state !== 'appeal') return
    const refresh = () => setNow(Date.now())
    const next = (held ? [due, expires] : [Date.parse(d.appeal || '')]).find(time => time > now)
    if (!next) return
    const timer = window.setTimeout(refresh, Math.min(next - Date.now(), 2_000_000_000))
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [held, d.state, d.appeal, due, expires, now])
  const label = (method: string) =>
    t(d.dual && method === 'evidence' ? 'signProposal' : 'escrow_' + method)
  async function sign(method: string) {
    let data = ''
    if (['evidence', 'report_death'].includes(method)) {
      if (!pdf || pdf.size > 2097152 || pdf.type !== 'application/pdf') throw Error(t('PDF gerekli.'))
      data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(pdf)
      })
    }
    const prepared = await api('escrow', {
      command: 'prepare',
      id: d.id,
      method,
      accept: true,
      consentHash: d.consent,
      confirmReview: checked,
      proofHash: d.proof,
      pdf: data,
      family: method === 'update_beneficiaries' ? people : undefined,
    })
    if (
      !window.confirm(
        [
          label(method),
          d.amount + ' XLM',
          prepared.contract,
          ...(prepared.proposal || []),
          t('Ağ ücreti') + ' ' + xlm(BigInt(prepared.fee)) + ' XLM',
        ].join('\n'),
      )
    )
      return
    const w = await import('@/lib/wallet')
    if ((await w.connect()) !== prepared.actor) throw Error(t('Varsayılan cüzdanı seçin.'))
    const xdr = await w.sign(prepared.xdr, prepared.actor)
    await run('submit', { id: d.id, xdr })
    toggle(false)
    confirm(false)
  }
  function button(method: string, enabled = true) {
    return (
      <Button disabled={busy || !configured || !enabled} onClick={() => s.task(() => sign(method))}>
        {label(method)}
      </Button>
    )
  }
  async function download(hash: string) {
    const { pdf } = await api('escrow', { command: 'document', id: d.id, hash })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([Uint8Array.from(atob(pdf), (x) => x.charCodeAt(0))], { type: 'application/pdf' }),
    )
    a.download = 'hayra-' + hash.slice(0, 8) + '.pdf'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  let updated: Allocation[] = []
  if (edit) {
    try {
      updated = allocate(people, d.amount)
    } catch {
      /* Incomplete edit */
    }
  }
  return (
    <article id={'plan-'+d.id}>
      <small>{t('escrow_' + d.state)}</small>
      <h3>
        {s.home.campaigns.find((c) => c.id === d.campaign)?.title || d.title} · {d.amount} XLM
      </h3>
      <bdi>{d.donor}</bdi>
      {owner && d.state === 'completed' && release && <CertificateLinks hash={release.hash} s={s}/>}
      {d.proxy && (
        <p>
          {d.name} · {d.count} · {d.proxy}
        </p>
      )}
      {d.due && (
        <p>
          {t('Son tarih')} {date(d.due)} · {t('İade sonu')} {date(d.expires!)}
        </p>
      )}
      {d.appeal && (
        <p>
          {t('İtiraz sonu')} {date(d.appeal)}
        </p>
      )}
      {d.family.length > 0 && <Shares s={s} plan={d.family} />}
      {d.terms && <details><summary>{t('acceptedTerms')}</summary><p>{d.terms}</p></details>}
      {held && now >= due && (
        <p role="status">{t(now < expires ? 'escrow_refundOpen' : 'giftReady')}</p>
      )}
      {d.documents.map((doc) => (
        <button className="hash" key={doc.hash} onClick={() => s.task(() => download(doc.hash))}>
          {t('Belgeyi indir')} · {t('escrow_' + doc.action)}
        </button>
      ))}
      {admin && held && (
        <label>
          {t('PDF gerekli.')}
          <input type="file" accept="application/pdf" onChange={(e) => file(e.target.files?.[0])} />
        </label>
      )}
      {edit && (
        <>
          <Family s={s} people={people} set={set} expert={false} />
          <Shares s={s} plan={updated} />
        </>
      )}
      {d.review && ['expert', 'review', 'disputed'].includes(d.state) && (
        <label>
          <input type="checkbox" checked={checked} onChange={(e) => confirm(e.target.checked)} />
          {t('reviewTerms')}
        </label>
      )}
      {d.dual && held && now < due && <p>{t('dualPayment')} · {d.proof?'1/2':'0/2'}</p>}
      <div className="actions">
        {owner && d.state === 'pending' && button('create_donation')}
        {owner &&
          d.state === 'draft' &&
          (!edit ? button('deposit') : button('update_beneficiaries', !!updated.length))}
        {owner && d.state === 'draft' && !d.expert && (
          <button onClick={() => toggle(!edit)}>{t(edit ? 'Kapat' : 'Düzenle')}</button>
        )}
        {owner &&
          held &&
          d.proof &&
          now < due &&
          button(
            'confirm_completion',
            d.documents.some((doc) => doc.action === 'evidence'),
          )}
        {owner && (d.state === 'return' || (held && now >= due && now < expires)) && button('refund')}
        {admin && held && now < due && button('evidence', !!pdf)}
        {admin && held && button('report_death', !!pdf)}
        {d.review && d.state === 'expert' && (
          <Button
            disabled={!checked || busy}
            onClick={() =>
              s.task(() => run('approve', { id: d.id, confirmReview: checked, consentHash: d.consent }))
            }
          >
            {t('Onayla')}
          </Button>
        )}
        {d.review &&
          d.state === 'review' &&
          button('verify_death', checked && d.documents.some((x) => x.action === 'report_death'))}
        {d.review && d.state === 'disputed' && button('reject_report', checked)}
        {['review', 'appeal'].includes(d.state) && button('dispute')}
        {admin &&
          ((held && now >= expires) || (d.state === 'appeal' && now >= Date.parse(d.appeal!))) &&
          button('distribute')}
        {configured && (
          <button disabled={busy} onClick={() => s.task(() => run('sync', { id: d.id }))}>
            {t('Sorgula')}
          </button>
        )}
      </div>
      {d.notices.map((n) => (
        <p className="stamp" key={n.message}>
          {date(n.created)} · {t('escrow_' + n.message)}
        </p>
      ))}
      <details>
        <summary>{t('Sözleşme hareketleri')}</summary>
        <bdi>{d.id}</bdi>
        {d.history.map((h) => (
          <p key={h.hash}>
            {date(h.created)} · {t('escrow_' + h.action)} · {short(h.actor)} · {t('escrow_' + h.status)}{' '}
            {link(h.hash)}
          </p>
        ))}
      </details>
    </article>
  )
}
export function Halal({ admin = false }: { admin?: boolean }) {
  const s = useSession()
  const { t, api, ready, user, warning, url } = s
  const [list, update] = useState<Listing>()
  const [filter, select] = useState('')
  async function run(command: string, data: object = {}) {
    if (command !== 'list') await api('escrow', { command, ...data })
    update(await api('escrow', { command: 'list', admin }))
  }
  useEffect(() => {
    if (ready && (user || admin)) void s.task(() => run('list'))
  }, [ready, admin])
  useEffect(()=>{
    if(list && location.hash.startsWith('#plan-'))document.getElementById(location.hash.slice(1))?.scrollIntoView()
  },[list])
  const groups: Record<string, string[]> = {
    held: ['held', 'draft', 'pending'],
    refund: ['return', 'refunded'],
    report_death: ['review', 'appeal', 'disputed'],
    expert: ['expert'],
    distribute: ['gift', 'inherited'],
    completed: ['completed'],
  }
  return (
    <>
      <Navbar {...s} />
      <main className="portal">
        <div className="wrap escrowPage">
          {admin && <AdminMenu {...s} />}
          <small>{t('TESTNET · GERÇEK ÖDEME YAPILMAZ')}</small>
          <h2>{t('Helal Bağış')}</h2>
          {warning}
          {ready && !admin && !user && (
            <a className="hash" href={url('/login')}>
              {t('Giriş yap')}
            </a>
          )}
          {list && !list.configured && <p role="status">{t('Soroban yapılandırması gerekli.')}</p>}
          {admin && (
            <div className="tabs">
              {['', ...Object.keys(groups)].map((k) => (
                <button key={k} aria-pressed={filter === k} onClick={() => select(k)}>
                  {t(k ? 'escrow_' + k : 'Tümü')}
                </button>
              ))}
            </div>
          )}
          {list?.rows
            .filter((d) => !filter || groups[filter].includes(d.state))
            .map((d) => (
              <RecordView
                key={d.id + d.consent + d.state}
                s={s}
                d={d}
                admin={admin}
                run={run}
                configured={list.configured}
              />
            ))}
          {ready && user && !admin && <NewDonation s={s} run={run} />}
        </div>
      </main>
    </>
  )
}
