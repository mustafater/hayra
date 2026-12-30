'use client'
import { useEffect,useState } from 'react'
import { BadgeCheck, Download, Link2 } from 'lucide-react'
import { Navbar } from './Navbar'
import { useSession,type Session } from './use-session'
import type { Certificate } from '@/services/certificates'

export function CertificateLinks({hash,s}:{hash:string;s:Session}){
  const [message,set]=useState('')
  const path=s.url('/verify/'+hash)
  async function download(){
    set('')
    try{
      const res=await fetch('/api/certificates/'+hash+'/pdf?lang='+s.lang)
      if(!res.ok)return set(res.status===404?'invalidCertificate':'checkUnavailable')
      const file=URL.createObjectURL(await res.blob())
      const a=document.createElement('a')
      a.href=file
      a.download='HAYRA-'+hash.slice(0,16)+'.pdf'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(file),30000)
    }catch{set('checkUnavailable')}
  }
  return <div className="receiptLinks">
    <a href={path}>{s.t('certificateTitle')} ↗</a>
    <button onClick={download}><Download size={16}/>{s.t('certificatePdf')}</button>
    <button onClick={async()=>{
      const link=location.origin+path
      try{await navigator.clipboard.writeText(link);set('linkCopied')}catch{set(link)}
    }}><Link2 size={16}/>{s.t('certificateLink')}</button>
    {message&&<p role="status">{s.t(message)}</p>}
  </div>
}

export function Verification({id}:{id:string}){
  const s=useSession()
  const {t,lang}=s
  const [result,set]=useState<Certificate|string>('reportLoading')
  const [retry,again]=useState(0)
  useEffect(()=>{
    const c=new AbortController()
    set('reportLoading')
    if(!/^[a-f0-9]{64}$/.test(id)){set('invalidCertificate');return}
    fetch('/api/certificates/'+id+'?lang='+lang,{signal:c.signal})
      .then(async r=>r.ok?await r.json():r.status===404?'invalidCertificate':'checkUnavailable')
      .then(v=>{if(!c.signal.aborted)set(v)})
      .catch(()=>{if(!c.signal.aborted)set('checkUnavailable')})
    return ()=>c.abort()
  },[id,lang,retry])
  return <><Navbar {...s}/><main className="wrap receiptPage">
    <small>HAYRA · STELLAR TESTNET</small><h2>{t('certificateTitle')}</h2>
    {typeof result==='string'?<p role="status">{t(result)} {result==='checkUnavailable'&&
      <button className="hash" onClick={()=>again(retry+1)}>{t('verifyRetry')}</button>}</p>:
    <><BadgeCheck size={48}/><h3>{t('certificateValid')}</h3>
    <p>{result.title}</p><h2><bdi>{result.amount} XLM</bdi></h2>
    <p>{s.date(result.date)}</p><p>{t('certificateNumber')}</p><bdi>{result.hash}</bdi>
    <p><a className="hash" href={'https://stellar.expert/explorer/testnet/tx/'+result.hash} rel="noreferrer" target="_blank">{t('certificateExplorer')} ↗</a></p></>}
    <hr/><p>{t('certificateNotice')}</p>
  </main></>
}
