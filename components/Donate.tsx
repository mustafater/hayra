'use client'
import {Review} from './Review'
import {formUrl} from '@/lib/insights'
import {useEffect} from 'react'
import {X} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {quote, consent} from '@/lib/domain.mjs'
import {useSession, link} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {CampaignList} from './CampaignList'

export function Donate(){
const s=useSession()
 const {home, busy, setError, panel, setPanel, setRows, selected, amount, setAmount, count, setCount, name, setName, ok, setOk, payment, setPayment, hash, setHash, dialog, task, ready, reload, connect, warning, t, url, api}=s
 useEffect(()=>{if(panel&&!dialog.current?.open)dialog.current?.showModal();else if(!panel)dialog.current?.close()},[panel])
 function close(){history.replaceState(null,'',url('/donate'));setPanel('');setError('');setName('');setOk(false);setPayment(undefined);setRows([])}
 async function prepare(){
 if(!selected)return
 const input={id:selected.id,amount,name,count,consent:ok}
 const expected=quote(selected,input).amount
 if(!home.wallet)await connect()
 const result=await api('prepare',{...input,expected,address:home.wallet})
 setPayment(result)
 }
 async function submit(){
 if(!payment)return
 const w=await import('@/lib/wallet')
 dialog.current?.close()
 try{
 if(await w.connect()!==home.wallet)throw Error(t("Varsayılan cüzdanı seçin."))
 const xdr=await w.sign(payment.xdr,home.wallet)
 const res=await api('submit',{id:payment.id,xdr})
 setHash(res.hash);setPanel('paid');await reload()
 }finally{dialog.current?.showModal()}
 }
return <><Navbar {...s}/><main className="portal"><div className="wrap">{warning}{ready&&<><details className="guide"><summary>{t('guide')}</summary><ol>{['join','connect','fund','approve','track'].map(k=><li key={k}>{t('guide_'+k)}</li>)}</ol></details><CampaignList {...s}/></>}</div></main> <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <div className="heading"><h3>{panel==='paid'?t('Ödeme doğrulandı'):selected?.title}</h3><button aria-label={t("Kapat")} disabled={busy} onClick={close}><X/></button></div>
 <small>{t("TESTNET · GERÇEK ÖDEME YAPILMAZ")}</small>
 {panel==='paid'?<><p>{t("İşlem kaydınız hazır.")} {link(hash)}</p><Review t={t}/>{formUrl()&&<p><a target="_blank" rel="noreferrer" href={formUrl()}>{t('rate')} ↗</a></p>}<a href={url("/account")}>{t("Bağışlarım →")}</a></>:payment?<><p>{t("Alıcı ·")} <bdi>{payment.recipient}</bdi></p><p>{Number(payment.amount)} {t("XLM · Ağ ücreti")} {payment.fee} XLM</p><Button disabled={busy} onClick={()=>task(submit)}>{t("İmzala ve gönder")}</Button></>:selected&&<>
 <p>{selected.description}</p>
 <a className="hash" href={url('/halal?campaign='+encodeURIComponent(selected.id))}>{t('Helal Bağış')} →</a>
 {selected.shares&&<label>{t("Hisse sayısı")}<input type="number" min={1} max={7} value={count} onChange={e=>setCount(Number(e.target.value))}/></label>}
 {selected.price?<b>{selected.price*count} {t("test XLM")}</b>:<label>{t("Bağış tutarı (XLM)")}<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
 {selected.proxy&&<><label>{t("Adına kesim yapılacak kişi")}<input placeholder={t("Örnek isim")} value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label><label><input type="checkbox" checked={ok} onChange={e=>setOk(e.target.checked)}/>{t(consent)}</label></>}
 <Button disabled={busy} onClick={()=>task(prepare)}>{home.wallet?t("Ödemeyi incele"):t("Cüzdan bağla ve devam et")}</Button></>}
 {busy&&<p>{t("İşlem bekleniyor…")}</p>}{warning}
 </dialog></>

}
