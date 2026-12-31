'use client'
import {useEffect,useState} from 'react'
import {Star} from 'lucide-react'
import {Button} from './ui/button'

export function Review({t}:{t:(key:string)=>string}){
  const [eligible,allow]=useState(false)
  const [values,set]=useState({rating:0,ease:0,note:''})
  const [status,update]=useState('')
  useEffect(()=>{
    const ctrl=new AbortController()
    fetch('/api/reviews',{signal:ctrl.signal}).then(r=>r.json()).then(data=>{
      if(data.eligible)allow(true)
      if(data.review)set(data.review)
    }).catch(()=>{})
    return ()=>ctrl.abort()
  },[])
  if(!eligible)return null
  return <article className="productReview">
    <h3>{t('rate')}</h3><p>{t('reviewPrivacy')}</p>
    {(['rating','ease'] as const).map(k=><fieldset key={k}>
      <legend>{t(k==='rating'?'yourRating':'ease')}</legend>
      {[1,2,3,4,5].map(v=><button type="button" key={v} aria-label={v+' / 5'} aria-pressed={values[k]===v}
        onClick={()=>{set({...values,[k]:v});update('')}}><Star fill={v<=values[k]?'currentColor':'none'}/></button>)}
    </fieldset>)}
    <label>{t('reviewNote')}<textarea maxLength={1000} value={values.note} onChange={e=>{set({...values,note:e.target.value});update('')}}/></label>
    <Button disabled={!values.rating||!values.ease||status==='reportLoading'} onClick={async()=>{
      update('reportLoading')
      try{
        const r=await fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)})
        update(r.ok?'reviewSaved':'reportError')
      }catch{update('reportError')}
    }}>{t('saveProof')}</Button>
    {status&&<p role="status">{t(status)}</p>}
  </article>
}
