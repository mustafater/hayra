'use client'
import {GmailConnect} from './GmailConnect'
import {useLanguage} from './use-language'
import {translate} from '../lib/i18n'
import {useEffect,useState} from 'react'
import {Button} from './ui/button'
type Settings={email:string,name:string,host:string,port:number,updated?:string}
type EventRow={id:string,purpose:string,result:string,created:string}
type Stats={apiOnly:boolean,config:Settings|null,events:EventRow[],local:boolean,periods:Record<string,number>[]}
const labels:Record<string,string>={test:'Test',verify:'Üyelik',reset:'Şifre yenileme',accepted:'Gmail kabul etti',failed:'Başarısız',unknown:'Sonuç belirsiz'}
const defaults={name:'HAYRA',email:'',host:'smtp.gmail.com',port:465}

export function MailPanel({api}:{api:(action:string,data?:object)=>Promise<any>}){
 const lang=useLanguage(),t=(k:string)=>translate(lang,k)
 const [stats,setStats]=useState<Stats>()
 const [form,setForm]=useState<Settings>(defaults)
 const [secret,setSecret]=useState('')
 const [recipient,setRecipient]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const [feedbackAction,setFeedbackAction]=useState('mailStats')
 async function load(init=false){
  const data:Stats=await api('mailStats')
  setStats(data)
  if(init){
   setForm(data.config?.host==='smtp.gmail.com'?data.config:defaults)
   setRecipient(data.config?.email||'')
  }
 }
 useEffect(()=>{load(true).catch(e=>setError(e.message))},[])
 async function run(action:string){
  if(busy)return
  setFeedbackAction(action)
  setBusy(true);setMessage('');setError('')
  try{
   if(action==='mailStats'){await load();return}
   const result=await api(action,action==='mailTest'?{recipient:recipient.trim()}:{...form,secret})
   setMessage(t(result.message))
   if(action==='mailSave')setSecret('')
   await load(action==='mailSave')
  }catch(e){
   setError((e as Error).message)
   if(action==='mailTest')await load().catch(()=>{})
  }finally{setBusy(false)}
 }
 const saved=stats?.config
 const sameSender=saved?.email===form.email.trim().toLowerCase()
 const feedback=<>{busy&&<p role="status">{t("İşlem sürüyor…")}</p>}{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</>
 return <section className="mailPanel">
 <div className="columns">
 <article><small>{stats?.apiOnly?'GMAIL API':'GMAIL API · SMTP'}</small><h3>{t("Gönderici ayarları")}</h3>
 <p>{saved?t("Son kayıtlı doğrulama ·")+' '+new Date(saved.updated!).toLocaleString(lang):stats?.local?t("Yerel test modu · İletiler dosyaya yazılıyor."):t("Panelden doğrulanmış hesap yok.")}</p>
 {feedbackAction==='mailStats'&&feedback}
 {stats&&<GmailConnect connected={saved?.host==='gmail.googleapis.com'?saved.email:undefined} apiOnly={stats.apiOnly}/>}
 {stats&&!stats.apiOnly&&<form autoComplete="off" noValidate onSubmit={e=>{e.preventDefault();void run('mailSave')}}>
 <fieldset disabled={!stats||busy}>
 <label>{t("Gönderici adı")}<input required maxLength={70} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
 <label>{t("Gmail adresi")}<input type="email" placeholder="ornek@gmail.com" required autoCapitalize="none" spellCheck={false} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
 <label>{t("SMTP sunucusu")}<input required value={form.host} onChange={e=>setForm({...form,host:e.target.value})}/></label>
 <label>{t("Port")}<select value={form.port} onChange={e=>setForm({...form,port:Number(e.target.value)})}><option value="465">465 · TLS</option><option value="587">587 · STARTTLS</option></select></label>
 <label>{t("Google uygulama şifresi")}<input type="password" required={!sameSender} autoComplete="new-password" value={secret} placeholder={sameSender?'•••• •••• •••• ••••':t("16 karakter")} onChange={e=>setSecret(e.target.value)}/></label>
 <p>{t("İki adımlı doğrulaması açık olan gönderici Google hesabından 16 karakterli uygulama şifresi oluşturun. Kopyalanan boşluklar otomatik temizlenir.")}</p>
 <p>{saved?t("Aynı Gmail adresi için boş bırakırsanız kayıtlı şifre korunur.")+' ':''}<a className="hash" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">{t("Uygulama şifresi oluştur ↗")}</a></p>
 <div className="actions"><Button type="button" variant="outline" onClick={()=>run('mailVerify')}>{t("Bağlantıyı kontrol et")}</Button><Button>{t("Doğrula ve kaydet")}</Button></div>
 </fieldset></form>}
 {['mailVerify','mailSave'].includes(feedbackAction)&&feedback}
 <form className="mailTotals" onSubmit={e=>{e.preventDefault();void run('mailTest')}}>
 <h3>{t("Test e-postası gönder")}</h3>
 <p>{saved?t("Gönderici ·")+' '+saved.email:t("Test için önce Gmail ayarlarını doğrulayıp kaydedin.")}</p>
 <label>{t("Test alıcısı")}<input type="email" required maxLength={254} disabled={busy||!saved}
  placeholder="ornek@hotmail.com" value={recipient}
  onChange={e=>{setRecipient(e.target.value);setMessage('');setError('')}}/></label>
 <p>{t("Tek bir adres girin. Test iletisi doğrulama kodu içermez.")}</p>
 <Button type="submit" disabled={busy||!saved||!recipient.trim()} variant="outline">{t("Test e-postası gönder")}</Button>
 {feedbackAction==='mailTest'&&feedback}
 </form>
 </article>
 <article><div className="heading"><h3>{t("Gönderim özeti")}</h3><button className="hash" disabled={busy} onClick={()=>run('mailStats')}>{t("Yenile")}</button></div>
 {stats?.periods.map((period,i)=><div key={i} className="mailTotals"><small>{[t("BUGÜN"),t("SON 7 GÜN"),t("TOPLAM")][i]}</small>
 {['accepted','failed','unknown'].map(status=><div className="heading" key={status}>{t(labels[status])}<b>{period[status]||0}</b></div>)}</div>)}
 <p>{t("Türkiye saati · Gmail’in kabul ettiği iletiler gelen kutusuna ulaşmamış olabilir. Yerel kayıtlar ve bağlantı kontrolleri sayılmaz.")}</p></article></div>
 <article><h3>{t("Son 30 gönderim")}</h3>
 {!stats?.events.length&&<p>{t("Henüz gönderim yok.")}</p>}
 {stats?.events.map(e=><div className="line" key={e.id}><span>{new Date(e.created).toLocaleString(lang)}</span><b>{t(labels[e.purpose])}</b><span>{t(labels[e.result])}</span></div>)}
 </article></section>
}
