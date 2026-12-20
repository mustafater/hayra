'use client'
import {ArrowUpRight, HeartHandshake, Wheat, MoonStar, Leaf} from 'lucide-react'
import {priority, type Session, type Campaign} from '@/components/use-session'
import type {ReactNode} from 'react'

export function CampaignList(s:Session){
 const {home, busy, filter, setFilter, t, url, section}=s
 const all=home.campaigns.filter(c=>c.active).sort((a,b)=>(priority.indexOf(a.id)+8)%8-(priority.indexOf(b.id)+8)%8)
 const shown=all.filter(c=>filter==='all'||(filter==='sacrifice'?c.proxy:!c.proxy))
function donate(c:Campaign){
 if(!home.profile){sessionStorage.donate=c.id;location.assign(url('/login'));return}
 location.assign(url('/donate?campaign='+encodeURIComponent(c.id)))
}
return <> <section id="bagis" className="wrap blockSpace">
 <small><Leaf size={16}/> {t("BAĞIŞ SEÇENEKLERİ")}</small>
 <div className="heading"><h2>{t("İyiliğe ortak olun")}</h2><div className="tabs">{['all','aid','sacrifice'].map((f,i)=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{[t("Tümü"),t("Yardım"),t("Kurban")][i]}</button>)}</div></div>
 <a className="hash" href={url('/halal')}>{t('Helal Bağış')} →</a>
 <div className="cards">{shown.map(c=><button className="card" key={c.id} onClick={()=>donate(c)}>
 <span className="symbol">{c.proxy?<MoonStar/>:c.id==='gida'?<Wheat/>:<HeartHandshake/>}</span>
 <h3>{c.title}</h3><p>{c.description}</p><b>{c.price?c.price+' XLM'+(c.shares?' '+t("/ hisse"):''):t("Tutarı siz belirleyin")}<ArrowUpRight/></b></button>)}</div>
 {!shown.length&&<p>{busy?t("Yükleniyor…"):t("Aktif kampanya bulunamadı.")}</p>}
 </section>
</>
}
