'use client'
import Script from 'next/script'
import {locale} from '@/lib/i18n'
import {type Session} from '@/components/use-session'
import type {ReactNode} from 'react'

export function GoogleLogin(s:Session){
 const {home, setError, finish, lang, t, api}=s
 const google=home.googleId?<><Script src="https://accounts.google.com/gsi/client" onError={()=>setError(t("Google yüklenemedi."))} onReady={()=>{void (async()=>{
 try{
 const {nonce}=await api('googleNonce')
 const gis=(window as any).google.accounts.id
 gis.initialize({client_id:home.googleId,nonce,callback:async({credential}:{credential:string})=>{
 try{await api('google',{credential});finish()}catch(e){setError((e as Error).message)}
 }})
 gis.renderButton(document.getElementById('google'),{type:'standard',shape:'pill',locale:lang})
 }catch{setError(t("Google bağlantısı kurulamadı."))}
 })()}}/><div id="google"/></>:<p className="note">{t("Google ile giriş bu kurulumda etkin değil.")}</p>
return google
}
