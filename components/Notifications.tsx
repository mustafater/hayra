'use client'
import {Bell,Check,X} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import type {Session} from './use-session'

type Inbox={unread:number;preview:boolean;rows:{id:string;message:string;escrowId:string;created:string;readAt:string|null}[]}
export function Notifications({t,url,date,lang}:Session){
  const dialog=useRef<HTMLDialogElement>(null)
  const [data,set]=useState<Inbox>()
  const [mail,show]=useState('')
  const [error,fail]=useState(false)
  const seq=useRef(0)
  async function request(action:string,id?:string){
    const token=++seq.current
    try{
      const r=await fetch('/api/notifications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,lang})})
      if(!r.ok)throw Error()
      const body=await r.json()
      if(token!==seq.current)return
      if(action==='preview')show(body.html)
      else set(body)
      fail(false)
    }catch{if(token===seq.current)fail(true)}
  }
  useEffect(()=>{
    show('')
    void request('refresh')
    const timer=setInterval(()=>{if(!document.hidden)void request('refresh')},60000)
    return ()=>{clearInterval(timer);seq.current++}
  },[lang])
  return <>
    <button type="button" className="inboxBell" aria-label={t('inbox')+' · '+(data?.unread||0)} onClick={()=>dialog.current?.showModal()}>
      <Bell size={18}/>{!!data?.unread&&<b>{data.unread}</b>}
    </button>
    <dialog className="noticeBox" ref={dialog} onClose={()=>show('')}>
      <div className="heading"><h3>{t('inbox')}</h3><button onClick={()=>dialog.current?.close()} aria-label={t('Kapat')}><X/></button></div>
      {error&&<p role="alert">{t('reportError')}</p>}
      {mail?<><button className="hash" onClick={()=>show('')}>{t('inbox')}</button><iframe sandbox="" title={t('mailPreview')} srcDoc={mail}/></>:
       data?.rows.length?data.rows.map(n=><div key={n.id} className="noticeRow">
        <a href={url('/halal#plan-'+n.escrowId)}>{!n.readAt&&'● '}{t('escrow_'+n.message)} ↗</a>
        <p>{date(n.created)} · <bdi>{n.escrowId.slice(0,8)}</bdi></p>
        {!n.readAt&&<button onClick={()=>request('read',n.id)}><Check size={14}/>{t('markRead')}</button>}
        {data.preview&&<button onClick={()=>request('preview',n.id)}>{t('mailPreview')}</button>}
      </div>):<p>{t(data?'inboxEmpty':'reportLoading')}</p>}
    </dialog>
  </>
}
