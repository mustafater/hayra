'use client'
import {useLanguage} from './use-language'
import {translate} from '../lib/i18n'
import {useEffect,useState} from 'react'
import {Wallet} from 'lucide-react'

const valid=(address:string)=>/^G[A-Z2-7]{55}$/.test(address)

export function WalletPreview({signed}:{signed:string}){
 const lang=useLanguage(),t=(k:string)=>translate(lang,k)
 const url=(k:string)=>'/'+lang+k
 const [address,setAddress]=useState('')
 const [available,setAvailable]=useState(false)
 const [requesting,setRequesting]=useState(false)
 const [error,setError]=useState(false)
 useEffect(()=>{
  if(signed||requesting)return
  let active=true,loading=false
  async function refresh(){
   if(loading||document.hidden)return
   loading=true
   try{
    const api=await import('@stellar/freighter-api')
    const connected=await api.isConnected()
    if(!active)return
    const present=!!connected.isConnected&&!connected.error
    setAvailable(present)
    const permission=present?await api.isAllowed():null
    const result=permission?.isAllowed&&!permission.error?await api.getAddress():null
    if(active)setAddress(result&&!result.error&&valid(result.address)?result.address:'')
   }catch{if(active)setAddress('')}
   finally{loading=false}
  }
  void refresh()
  const timer=window.setInterval(refresh,4000)
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{
   active=false
   window.clearInterval(timer)
   window.removeEventListener('focus',refresh)
   document.removeEventListener('visibilitychange',refresh)
  }
 },[signed,requesting])
 async function allow(){
  setRequesting(true);setError(false)
  try{
   const api=await import('@stellar/freighter-api')
   const result=await api.requestAccess()
   if(result.error||!valid(result.address))throw Error()
   setAddress(result.address)
  }catch{setError(true)}
  finally{setRequesting(false)}
 }
 const key=signed||address
 if(!key&&!available)return null
 return <div className="previewWallet" aria-live="polite">
 {key?<><strong><Wallet size={17}/>{signed?t("İmzalanan cüzdan"):'Freighter'} {t("· Açık adres")}</strong>
 <code>{key}</code></>:<>
 <button type="button" disabled={requesting} onClick={allow}><Wallet size={17}/>{requesting?t("Freighter onayı bekleniyor…"):t("Freighter adresimi göster")}</button>
 {error&&<span>{t("Adres alınamadı. Cüzdan kilidini ve site iznini kontrol edin.")}</span>}
 </>}
 </div>
}
