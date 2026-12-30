'use client'
import {countryChoices} from '@/lib/countries'
import {useState} from 'react'
import {Button} from '@/components/ui/button'
import {locale, languages} from '@/lib/i18n'
import {useSession} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {AdminMenu} from './AdminMenu'

export function Campaigns(){
const s=useSession()
 const {home, busy, filter, edit, setEdit, task, ready, reload, warning, t, api}=s
const [language,pick]=useState('tr')
 const tr=edit?.translations?.find(x=>x.locale===language)
 function update(k:'title'|'description',value:string){
 if(!edit)return
 if(language==='tr')setEdit({...edit,[k]:value})
 else setEdit({...edit,translations:[...(edit.translations||[]).filter(x=>x.locale!==language),{title:'',description:'',...tr,locale:language,[k]:value}]})
 }
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><AdminMenu {...s}/><article><h3>{t("Kampanyalar ve fiyatlar")}</h3>{home.campaigns.map(c=><button className="line" key={c.id} onClick={()=>{pick('tr');setEdit(c)}}>{c.title} · {c.active?t("Yayında"):t("Kapalı")} ✎</button>)}
 <button className="line" onClick={()=>{pick('tr');setEdit({id:crypto.randomUUID(),title:'',description:'',price:null,active:true,shares:false,proxy:false})}}>{t("+ Kampanya ekle")}</button>
 {edit&&<form onSubmit={e=>{e.preventDefault();void task(async()=>{if(!edit.title.trim()||!edit.description.trim()){pick('tr');throw Error(t("Kampanya bilgilerini kontrol edin."))}await api('campaign',edit);await reload();setEdit(undefined)})}}>
 <div className="tabs">{languages.map(k=><button type="button" aria-pressed={k===language} key={k} onClick={()=>pick(k)}>{k.toUpperCase()}{k==='tr'?' *':''}</button>)}</div>
 <label>{t('dispatchCountry')}<select value={edit.dispatchCountry||''} onChange={e=>setEdit({...edit,dispatchCountry:e.target.value||null})}>
 <option value="">{t('noCountry')}</option>
 {countryChoices(s.lang).map(([code,name])=><option key={code} value={code}>{name}</option>)}
 </select></label>
 <label>{t('destination')}<select value={edit.country||''} onChange={e=>setEdit({...edit,country:e.target.value||null})}>
 <option value="">{t('noCountry')}</option>
 {countryChoices(s.lang).map(([code,name])=><option key={code} value={code}>{name}</option>)}
 </select></label>
 <label>{t("Başlık")}<input dir={language==='ar'?'rtl':'ltr'} maxLength={70} required={language==='tr'} value={language==='tr'?edit.title:tr?.title||''} onChange={e=>update('title',e.target.value)}/></label>
 <label>{t("Açıklama")}<input dir={language==='ar'?'rtl':'ltr'} maxLength={250} required={language==='tr'} value={language==='tr'?edit.description:tr?.description||''} onChange={e=>update('description',e.target.value)}/></label>
 {(['active','proxy','shares'] as const).map((k,i)=><label key={k}><input type="checkbox" checked={edit[k]} onChange={e=>setEdit({...edit,[k]:e.target.checked})}/>{[t("Aktif"),t("Vekâletli kurban"),t("Hisseli")][i]}</label>)}
 {edit.proxy&&<label>{t("Birim fiyat (XLM)")}<input type="number" min="1" required value={edit.price||''} onChange={e=>setEdit({...edit,price:Number(e.target.value)})}/></label>}
 <Button disabled={busy}>{t("Kaydet")}</Button></form>}</article></>}</div></main></>
}
