'use client'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { useSession } from './use-session'

export function HelpPage() {
  const session = useSession()
  const { url, t } = session
  return <>
    <Navbar {...session}/>
    <main className="wrap legalPage">
      <p>HAYRA · Stellar Testnet</p>
      <h1>{t('help.title')}</h1>
      {['mail', 'expired', 'password', 'wallet', 'security'].map(topic =>
        <section key={topic} id={topic}>
          <h2>{t('help.' + topic)}</h2>
          <p>{t('help.' + topic + 'Body')}</p>
          {topic === 'password' && <a className="hash" href={url('/forgot-password')}>{t('Şifremi unuttum')}</a>}
        </section>
      )}
    </main>
    <Footer url={url} t={t}/>
  </>
}
