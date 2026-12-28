'use client'
import {Eye, EyeOff} from 'lucide-react'
import {Wallet} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {CodeForm} from '@/components/code-form'
import {WalletPreview} from '@/components/wallet-preview'
import {useSession} from '@/components/use-session'
import type {ReactNode} from 'react'
import {Navbar} from '@/components/Navbar'
import {GoogleLogin} from '@/components/GoogleLogin'

export function AuthScreen(){
const s=useSession()
 const {home, busy, error, task, path, showPassword, setShowPassword, ready, enroll, user, finish, connect, warning, t, url, api}=s
 const signup=!!enroll||path==='/register',forgot=path==='/forgot-password'&&!enroll,verify=path==='/verify'&&!enroll
 const authForm=verify?<CodeForm api={api} finish={finish} local={!!home.devMail}/>:<article className="auth">
 <small><i/> STELLAR TESTNET</small>
 <h2>{signup?t("Üye ol"):forgot?t("Şifremi unuttum"):t("Giriş yap")}</h2>
 {!forgot&&!verify&&<WalletPreview signed={enroll}/>}
 {enroll?<p>{t("İmza doğrulandı. Üyeliğiniz için bilgilerinizi tamamlayın.")}</p>:!forgot&&!verify&&<p>{t("Bağış yapmak ve bağışlarınızı takip etmek için")} {signup?t("hesap oluşturun."):t("oturum açın.")}</p>}
 <form onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));void task(async()=>{
 const result=await api(signup?'signup':forgot?'forgot':'password',{...data,enroll:!!enroll})
 if(result.sent){
  sessionStorage.setItem('otp-'+result.purpose,String(Date.now()))
  location.assign(url('/verify?islem=')+result.purpose)
 }else finish()
 })}}>
 {signup&&<div className="pair"><label>{t("Ad")}<input required name="first" autoComplete="given-name" maxLength={70}/></label><label>{t("Soyad")}<input required name="last" autoComplete="family-name" maxLength={70}/></label></div>}
 {!verify&&<label>{t("E-posta")}<input required type="email" name="email" autoComplete="email"/></label>}
 {!forgot&&!enroll&&<div className="passwordField"><label htmlFor="password">{t("Şifre")}</label>
 <div><input id="password" name="password" type={!verify&&showPassword?'text':'password'} required minLength={12} maxLength={128} placeholder={t("En az 12 karakter")} autoComplete={signup?'new-password':'current-password'}/>
 {!verify&&<button type="button" aria-label={showPassword?t("Şifreyi gizle"):t("Şifreyi göster")} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={20}/>:<Eye size={20}/>}</button>}
 </div></div>}
 <Button disabled={busy}>{signup||forgot?t("Doğrulama kodu gönder"):t("Giriş yap")}</Button></form>
 {!verify&&!forgot&&!enroll&&<>
 {!signup&&<a className="hash" href={url("/forgot-password")}>{t("Şifremi unuttum")}</a>}
 <div className="divider">{path==='/login'?t("ve"):t("veya")}</div>
 <Button variant="outline" disabled={busy} onClick={()=>task(connect)}><Wallet size={17}/>{t("Stellar cüzdanıyla devam et")}</Button><GoogleLogin key={s.lang} {...s}/>
 </>}
 <a className="hash" href={url(signup||verify||forgot?'/login':'/register')}>{signup||verify||forgot?t("Giriş yap"):t("Hesabınız yok mu? Üye olun")} →</a>
 </article>
 const signedIn=user&&!verify&&<article className="auth">
   <small><i/> HAYRA</small>
   <h2>{t('auth.signedIn')}</h2>
   <p>{t(signup?'auth.switchForSignup':'auth.switchAccount')}</p>
   <Button disabled={busy} onClick={()=>task(()=>s.signOut(path))}>
     {t(signup?'auth.signOutRegister':'auth.signOutContinue')}
   </Button>
   <a className="hash" href={url('/account')}>{t('Hesabım')}</a>
 </article>
 return <><Navbar {...s}/><main className="portal"><div className="wrap">
 {warning}{!ready?(!error&&t("Yükleniyor…")):signedIn||authForm}
 </div></main></>

}
