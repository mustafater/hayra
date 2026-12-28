'use client'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { useSession } from './use-session'
import documents from '@/locales/legal.json'

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const session = useSession()
  const { lang, t, url } = session
  const { contact, revoke, limited } = documents[lang]
  return <>
    <Navbar {...session}/>
    <main className="wrap legalPage">
      <p>HAYRA · Stellar Testnet</p>
      <h1>{t('legal.' + kind)}</h1>
      {documents[lang][kind].map(([heading, text]) => <section key={heading}>
        <h2>{heading}</h2>
        <p>{text}</p>
      </section>)}
      {kind === 'privacy' && <div className="policyLinks">
        <a href="https://myaccount.google.com/connections">{revoke}</a>
        <a href="https://developers.google.com/terms/api-services-user-data-policy">{limited}</a>
      </div>}
      <h2>{contact[0]}</h2>
      <p>{contact[1]}</p>
    </main>
    <Footer url={url} t={t}/>
  </>
}
