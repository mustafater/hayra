'use client'
import { CertificateLinks } from './Certificate'
import {Button} from '@/components/ui/button'
import {consent, stages} from '@/lib/domain.mjs'
import {link, type Session, type Row} from '@/components/use-session'
import type {ReactNode} from 'react'

export function History({s,list}:{s:Session,list:Row[]}){
 const {busy, amount, count, name, hash, task, admin, change, t, date}=s
 const history=(list:Row[])=>list.length?list.map(r=><details key={r.id}>
 <summary>{r.title||t("Eski bağış")} · {Number(r.amount)} XLM · {r.stage<0?(Date.parse(r.expires)<Date.now()?t("Doğrulanmadı"):t("Onay bekliyor")):t(stages[r.stage])}<span className="stamp">{date(r.created)}</span></summary>
 {r.locked?<p>{r.state==='pending'?t("Vekâlet talebi inceleniyor"):r.state==='rejected'?t("Talep reddedildi"):r.stage>=0?<Button disabled={busy} onClick={()=>task(()=>change('access',{id:r.id}))}>{t("Vekâlet bilgilerini talep et")}</Button>:t("Vekâlet gizli")}</p>:<>
 <p><bdi>{r.wallet}</bdi> · {link(r.hash)}</p>
 {!admin&&r.stage>=0&&<CertificateLinks hash={r.hash} s={s}/>}
 {r.name&&<p>{r.name} · {r.count} {t("adet ·")} {r.consent}</p>}
 {r.history.map(h=><div key={h.stage}>{date(h.date)} · {t(stages[h.stage])}</div>)}</>}
 {r.stage<0&&<Button disabled={busy} onClick={()=>task(()=>change('check',{id:r.id}))}>{t("Tekrar sorgula")}</Button>}
 {admin&&r.consent&&r.stage<stages.length-1&&<Button disabled={busy} onClick={()=>{if(confirm(t(stages[r.stage+1])+' '+t("olarak kaydedilsin mi?")))void task(()=>change('advance',{id:r.id,stage:r.stage}))}}>{t(stages[r.stage+1])}</Button>}
 </details>):<p>{t("Henüz kayıt yok.")}</p>
return <>{history(list)}</>
}
