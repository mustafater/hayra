'use client'
import {Button} from '@/components/ui/button'
import {useSession, type Row} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {History} from '@/components/History'
import {AdminMenu} from './AdminMenu'

export function Requests(){
const s=useSession()
 const {busy, rows, name, task, ready, members, requests, change, warning, t, date}=s
const history=(list:Row[])=><History s={s} list={list}/>
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><article><h3>{t("Vekâlet bilgilerine erişim")}</h3>{!requests.length&&<p>{t("Talep yok.")}</p>}{requests.map(r=>{
 const m=members.find(m=>m.id===r.memberId),d=rows.find(d=>d.id===r.donationId)
 return <details key={r.id}><summary>{m?.name} · {date(r.created)} · {r.state==='pending'?t("Bekliyor"):r.state==='approved'?t("Onaylandı"):t("Reddedildi")}</summary>
 <p>{m?.email} · <bdi>{d?.wallet}</bdi></p>{d&&history([d])}
 {r.state==='pending'&&r.memberId!==s.user?.id&&!m?.wallets.some(w=>w.address===s.home.adminWallet)&&<form onSubmit={e=>{e.preventDefault();void task(()=>change('decide',{id:r.id,state:'approved',checked:true}))}}>
 <label><input type="checkbox" required/>{t("Kimliği ve bağış ile ilişkisini kontrol ettim.")}</label>
 <Button disabled={busy}>{t("Onayla")}</Button> <Button type="button" variant="outline" disabled={busy} onClick={()=>task(()=>change('decide',{id:r.id,state:'rejected'}))}>{t("Reddet")}</Button></form>}</details>
 })}</article></>}</div></main></>
}
