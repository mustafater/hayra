'use client'
import {useState} from 'react'
import {Button} from '@/components/ui/button'
import {useSession, type Row} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {History} from '@/components/History'
import {AdminMenu} from './AdminMenu'

export function Members(){
const s=useSession()
 const {busy, filter, rows, name, task, ready, members, user, change, warning, t, date}=s
const [search,find]=useState('')
const history=(list:Row[])=><History s={s} list={list}/>
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><article><label>{t("Üye ara")}<input type="search" placeholder={t("Ad, e-posta veya cüzdan")} value={search} onChange={e=>find(e.target.value)}/></label>
 {members.filter(m=>[m.name,m.email,...m.wallets.map(w=>w.address)].join(' ').toLocaleLowerCase('tr').includes(search.toLocaleLowerCase('tr'))).map(m=><details key={m.id}>
 <summary>{m.name} · {m.email} · {m.suspended?t("Askıda"):t("Aktif")}</summary><p>{t("Kayıt ·")} {date(m.created)}</p>
 {m.wallets.map(w=><p key={w.address}><bdi>{w.address}</bdi></p>)}
 {m.id!==user?.id&&!m.wallets.some(w=>w.address===s.home.adminWallet)&&<Button disabled={busy} variant="outline" onClick={()=>{if(confirm(m.email+' '+t("için hesap durumu değiştirilsin mi?")))void task(()=>change('suspend',{id:m.id,value:!m.suspended}))}}>{m.suspended?t("Etkinleştir"):t("Askıya al")}</Button>}
 <h3>{t("Bağış geçmişi")}</h3>{history(rows.filter(r=>r.memberId===m.id||!r.memberId&&m.wallets.some(w=>w.address===r.wallet)))}
 </details>)}</article></>}</div></main></>
}
