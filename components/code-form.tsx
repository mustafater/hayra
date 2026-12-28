'use client'
import {useLanguage} from './use-language'
import {translate} from '../lib/i18n'
import {useEffect,useState} from 'react'
import {MailCheck,Eye,EyeOff} from 'lucide-react'
import {Button} from './ui/button'
type Api=(action:string,data?:object)=>Promise<any>

export function CodeForm({api,finish,local}:{api:Api,finish:()=>void,local:boolean}){
 const lang=useLanguage(),t=(k:string)=>translate(lang,k)
 const url=(k:string)=>'/'+lang+k
 const [purpose,setPurpose]=useState('')
 const [code,setCode]=useState('')
 const [time,setTime]=useState(0)
 const [phase,setPhase]=useState('code')
 const [busy,setBusy]=useState(false)
 const [show,setShow]=useState(false)
 const [error,setError]=useState('')
 const [sent,setSent]=useState(false)
 useEffect(()=>{
  const value=new URLSearchParams(location.search).get('islem')
  if(!value||!['reset','verify'].includes(value)){setPhase('invalid');return}
  setPurpose(value)
  const tick=()=>setTime(Math.max(0,Math.ceil((Number(sessionStorage.getItem('otp-'+value)||0)+600000-Date.now())/1000)))
  tick()
  const timer=setInterval(tick,1000)
  return ()=>clearInterval(timer)
 },[])
 const reset=purpose==='reset'
 const again=url(reset?'/forgot-password':'/register')
 async function submit(action:string,password?:FormDataEntryValue|null){
  if(busy)return
  setBusy(true);setError('');setSent(false)
  try{
   const result=await api(action,{purpose,code,password})
   setCode('')
   if(result.sent){
    sessionStorage.setItem('otp-'+purpose,String(Date.now()))
    setTime(600);setSent(true)
   }else if(result.verified){setPhase('password')}
   else if(result.reset){setPhase('done')}
   else finish()
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 return <article className="auth">
 <small><MailCheck size={18}/> HAYRA · {t("E-posta")}</small>
 {phase==='invalid'?<><h2>{t("Yeni kod gerekli")}</h2><p>{t("Eski bağlantılar artık kullanılmıyor.")}</p><a href={url("/register")}>{t("Üye ol")}</a> · <a href={url("/forgot-password")}>{t("Şifremi unuttum")}</a></>:
 phase==='done'?<><h2>{t("Şifreniz güncellendi")}</h2><p>{t("Önceki oturumlarınız kapatıldı.")}</p><a className="hash" href={url("/login")}>{t("Giriş yap →")}</a></>:
 phase==='password'?<form onSubmit={e=>{e.preventDefault();void submit('reset',new FormData(e.currentTarget).get('password'))}}>
 <h2>{t("Yeni şifre")}</h2><div className="passwordField"><label htmlFor="newPass">{t("Yeni şifreniz")}</label>
 <div><input id="newPass" required name="password" type={show?'text':'password'} autoComplete="new-password" minLength={12} maxLength={128} placeholder={t("En az 12 karakter")}/>
 <button type="button" aria-label={show?t("Şifreyi gizle"):t("Şifreyi göster")} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</button></div></div>
 <Button disabled={busy}>{t("Şifreyi kaydet")}</Button></form>:
 purpose&&<>
 <h2>{reset?t("Şifre yenileme"):t("E-postanı doğrula")}</h2>
 <p role="status">{sent?t("Yeni kod istendi.")+' ':''}{local?t("Test modu · Projenin .local-mail klasöründeki son iletiden kodu alın."):reset?t("Bu e-posta ile bir hesap varsa yenileme kodu gönderildi."):t("E-postanıza gönderilen 6 haneli kodu girin.")}</p>
 <form onSubmit={e=>{e.preventDefault();void submit('verify')}}>
 <label htmlFor="otp">{t("Doğrulama kodu")}</label>
 <div className="otpSlots" dir="ltr">
   {Array.from({length:6},(_,i)=><span aria-hidden="true" key={i}/>)}
   <input id="otp" className="otpInput" autoFocus required inputMode="numeric" autoComplete="one-time-code"
     aria-describedby="otpRemaining" value={code} onChange={e=>setCode(e.target.value
       .replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/\D/g,'').slice(0,6))}/>
 </div>
 <div className="otpTimer">
   <p id="otpRemaining">{time?<>{t("Kalan süre")} <bdi dir="ltr">{Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</bdi></>:t("Kodun süresi doldu. İşlemi yeniden başlatın.")}</p>
   <progress aria-label={t('Kalan süre')} max={600} value={time}/>
 </div>
 <Button disabled={busy||code.length!==6||!time}>{reset?t("Kodu doğrula"):t("Üyeliği doğrula")}</Button>
 </form>
 {time>0&&<Button variant="outline" disabled={busy||time>540} onClick={()=>submit('resend')}>{time>540?t("Tekrar gönder ·")+' '+(time-540)+' '+t('otp.seconds'):t("Kodu tekrar gönder")}</Button>}
 <p className="otpHelp">{t('otp.spam')} <a href={url('/help')} target="_blank" rel="noopener">{t('help.title')}</a></p>
 </>}
 {error&&<p role="alert">{error}</p>}
 {phase!=='done'&&phase!=='invalid'&&<a href={again} className="hash">{t("İşlemi yeniden başlat")}</a>}
 </article>
}
