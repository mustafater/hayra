'use client'
import {Notifications} from './Notifications'
import {Sun, Monitor} from 'lucide-react'
import {Wallet, ArrowUpRight, MoonStar, Menu, X} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {locale, languages} from '@/lib/i18n'
import {short, type Session} from '@/components/use-session'
import type {ReactNode} from 'react'

export function Navbar(s:Session){
 const {home, busy, menu, setMenu, setFilter, select, ok, task, theme, user, admin, apply, connect, lang, t, url, api}=s
function Brand(){return <a href={url("")} className="brand"><img width="42" height="42" alt="" src="/icon.svg"/>HAYRA</a>}
 const nav=<><a href={url("/donate")} onClick={()=>{setFilter('all');setMenu(false)}}>{t("Bağışlar")}</a><a href={url("#seffaf")}>{t("Şeffaflık")}</a>{user?<>
 {home.wallet?<a className="walletAddress" href={url("/account")} title={home.wallet} aria-label={t("Cüzdan adresi")+' '+home.wallet}><Wallet size={16}/>{short(home.wallet)}</a>
 :<button className="walletAddress" disabled={busy} onClick={()=>{setMenu(false);void task(connect)}}><Wallet size={16}/>{t("Cüzdan bağla")}</button>}
 <a href={url("/account")}>{t("Bağışlarım")}</a><button onClick={()=>task(s.signOut)}>{t("Çıkış")}</button></>:<a href={url("/register")}>{t("Üye ol")}</a>}
 {home.admin?<a href={url('/admin')}>{t("Yönetim")}</a>
 :user?.canAdmin&&<a href={url('/admin/login')}>{t("Yönetici girişi")}</a>}
 {home.admin&&<button disabled={busy} onClick={()=>task(async()=>{await api('adminLogout');location.assign(url('/admin/login'))})}>{t("Yönetici çıkışı")}</button>}</>
 const header=<header><div className={user?'wrap bar memberBar':'wrap bar'}><Brand/>{!user&&<nav>{nav}</nav>}
 <div className="tools">{user&&<Notifications key={user.id} {...s}/>}
 <select className="language" aria-label={t("Dil")} value={lang} disabled={busy} onChange={e=>{
 const next=e.target.value
 void task(async()=>{
 const res=await fetch('/api/account/locale',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lang:next})})
 if(!res.ok)throw Error(t("Dil kaydedilemedi."))
 const u=new URL(location.href)
 u.pathname=u.pathname.replace(/^\/[^/]+/,'/'+next)
 window.history.pushState(null,'',u.pathname+u.search+u.hash)
 })
 }}>{languages.map(k=><option key={k} value={k}>{{tr:'Türkçe',en:'English',es:'Español',ar:'العربية'}[k]}</option>)}</select><label className="theme">{theme==='dark'?<MoonStar/>:theme==='light'?<Sun/>:<Monitor/>}
 <select aria-label={t("Tema")} value={theme} disabled={busy} onChange={e=>{
  const next=e.target.value
  apply(next)
  if(user){
   void task(async()=>{await api('theme',{theme:next})})
  }else{
   try{localStorage.setItem('guestTheme',next)}catch{/* Keep the selection for this page when storage is blocked. */}
  }
 }}>
 <option value="system">{t("Sistem")}</option><option value="light">{t("Açık")}</option><option value="dark">{t("Koyu")}</option></select></label>
 <Button asChild><a href={url(user?'/account':'/login')}>{user?t("Hesabım"):t("Giriş yap")} <ArrowUpRight size={16}/></a></Button>
 <button className="mobile" aria-label={t("Menü")} aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
 {user&&<nav>{nav}</nav>}</div>{menu&&<div className="drop">{nav}</div>}</header>
return header
}
