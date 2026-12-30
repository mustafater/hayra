'use client'
import {Wallet} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Navbar} from './Navbar'
import {useSession} from './use-session'

export function AdminLogin(){
 const s=useSession()
 const {busy,denied,ready,task,warning,t,url,api}=s

 async function signIn(){
  s.setDenied(false)
  const wallet=await import('@/lib/wallet')
  const address=await wallet.connect()
  const challenge=await api('adminChallenge',{address})
  const xdr=await wallet.sign(challenge.xdr,address)
  await api('adminLogin',{xdr})
  location.assign(url('/admin'))
 }

 return <><Navbar {...s}/><main className="portal"><div className="wrap">
  {denied&&<p role="alert">{t("Yetkiniz yoktur.")}</p>}
  {warning}
  <article className="auth">
   <small>STELLAR TESTNET</small>
   <h2>{t("Yönetici girişi")}</h2>
   <p>{t("Yönetici paneline erişmek için yetkili Stellar cüzdanınızla imzalayın.")}</p>
   <Button disabled={busy||!ready} onClick={()=>task(signIn)}><Wallet size={17}/>{t("Yönetici cüzdanıyla doğrula")}</Button>
   <a className="hash" href={url('/login')}>{t("Üye girişi")} →</a>
  </article>
 </div></main></>
}
