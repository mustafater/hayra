'use client'
import {consent, stages} from '@/lib/domain.mjs'
import {useSession, short, type Row} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {History} from '@/components/History'
import {AdminMenu} from './AdminMenu'

export function Overview(){
const s=useSession()
 const {home, filter, rows, amount, ready, members, requests, admin, warning, lang, t, url}=s
 const pending=requests.filter(r=>r.state==='pending')
 const queue=rows.filter(r=>r.consent&&r.stage<stages.length-1)
 const days=Array.from({length:7},(_,i)=>{const day=new Date();day.setDate(day.getDate()-6+i);return {day,total:rows.filter(r=>new Date(r.created).toDateString()===day.toDateString()).reduce((sum,r)=>sum+Number(r.amount),0)}})
const history=(list:Row[])=><History s={s} list={list}/>
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><><div className="stats">{[[t("Toplam XLM"),Number(home.total)],[t("Bağış"),rows.length],[t("Üye"),members.length],[t("Bekleyen iş"),pending.length+queue.length]].map(([k,n])=><article key={k}><small>{k}</small><h2>{n}</h2></article>)}</div>
 <article><h3>{t("Son 7 gün · XLM")}</h3><div className="chart">{days.map(({day,total})=><div key={day.getTime()}><b>{total}</b><i style={{height:2+100*total/Math.max(0.0000001,...days.map(d=>d.total))}}/>{day.toLocaleDateString(lang,{weekday:'short'})}</div>)}</div></article>
 <div className="columns"><article><h3>{t("Son bağışlar")}</h3>{history(rows.slice(0,5))}</article>
 <article><h3>{t("Bekleyen işler")}</h3><button className="line" onClick={()=>location.assign(url('/admin/requests'))}>{t("Vekâlet talepleri")} <b>{pending.length} →</b></button>{history(queue)}</article></div></></>}</div></main></>
}
