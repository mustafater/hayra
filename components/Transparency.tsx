'use client'
import {useEffect,useState} from 'react'
import dynamic from 'next/dynamic'
import { Globe2 } from 'lucide-react'
import type {Dashboard} from '@/services/transparency'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import {useSession,link,type Session} from './use-session'
const WorldMap=dynamic(()=>import('./WorldMap'),{ssr:false})

export function Transparency(){
  const s=useSession()
  return <><Navbar {...s}/><main className="wrap blockSpace">
    <small>STELLAR TESTNET</small><h2>{s.t('Şeffaflık')}</h2>
    <Report s={s}/>
  </main><Footer url={s.url} t={s.t}/></>
}

export function Report({s,compact=false}:{s:Session;compact?:boolean}){
  const {t,lang,home,url}=s
  const [campaign,choose]=useState('')
  const [from,start]=useState('')
  const [to,end]=useState('')
  const [period,group]=useState('day')
  const [selected,select]=useState<string|null>(null)
  const [report,update]=useState<Dashboard>()
  const [error,fail]=useState('')
  const query=new URLSearchParams({period,campaign,from,to}).toString()
  useEffect(()=>{
    const ctrl=new AbortController()
    let timer:ReturnType<typeof setTimeout>
    update(undefined);fail('');select(null)
    async function reload(){
      try{
        const r=await fetch('/api/transparency?'+query,{signal:ctrl.signal,cache:'no-store'})
        if(!r.ok)throw Error(r.status===400?'invalidFilter':'reportUnavailable')
        const data=await r.json()
        if(!ctrl.signal.aborted){update(data);fail('')}
      }catch(e){
        if(!ctrl.signal.aborted)fail(e instanceof Error&&e.message==='invalidFilter'?'invalidFilter':'reportUnavailable')
      }
      if(!ctrl.signal.aborted)timer=setTimeout(reload,30000)
    }
    void reload()
    return ()=>{ctrl.abort();clearTimeout(timer)}
  },[query])
  const names=new Intl.DisplayNames(lang,{type:'region'})
  const amounts=new Intl.NumberFormat(lang,{maximumFractionDigits:7})
  const money=(value:number|string)=><bdi>{amounts.format(Number(value))} XLM</bdi>
  const title=(id:string)=>home.campaigns.find(c=>c.id===id)?.title||id
  const countries=new Map<string,{amount:number;count:number;name:string}>()
  for(const r of report?.regions||[]){
    const code=r.country||''
    const current=countries.get(code)||{amount:0,count:0,name:code?names.of(code)!:t('noCountry')}
    current.amount+=Number(r.amount)
    current.count+=r.count
    countries.set(code,current)
  }
  const sorted=Array.from(countries).sort((a,b)=>b[1].amount-a[1].amount)
  const active=selected??sorted.find(([code])=>code)?.[0]??''
  const totals=report?.totals
  const peak=Math.max(0,...(report?.series||[]).map(p=>Number(p.amount)))
  return <div className="impact">
    {compact?<a className="hash" href={url('/transparency')}>{t('reportOpen')} ↗</a>:<>
      <p>{t('reportNote')}</p>
      <div className="impactFilters">
        <label>{t('Kampanya')}<select value={campaign} onChange={e=>choose(e.target.value)}>
          <option value="">{t('reportAll')}</option>
          {home.campaigns.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
        </select></label>
        <label>{t('reportStart')}<input type="date" value={from} max={to} onChange={e=>start(e.target.value)}/></label>
        <label>{t('reportEnd')}<input type="date" value={to} min={from} onChange={e=>end(e.target.value)}/></label>
      </div></>}
    {error&&<p role="alert">{t(error)}</p>}
    {!report&&!error&&<p role="status">{t('reportLoading')}</p>}
    {report&&totals&&<>
      <div className="impactGrid">
        {(['total','paid','held','refunded','family'] as const).slice(0,compact?3:5).map(k=>
          <div key={k}>{t('report'+k[0].toUpperCase()+k.slice(1))}<strong>{money(totals[k])}</strong></div>)}
        {!compact&&<>
          <div>{t('reportDonors')}<strong>{totals.donors}</strong></div>
          <div>{t('reportActive')}<strong>{home.campaigns.filter(c=>c.active&&(!campaign||c.id===campaign)).length}</strong></div>
          <div>{t('reportCountries')}<strong>{sorted.filter(([code])=>code).length}</strong></div>
        </>}
      </div>
      <p className="impactTime">{t('reportUpdated')} · {s.date(report.updated)}</p>
      {!compact&&<div className="impactBox">
        <div className="impactHead"><h3>{t('reportTrend')}</h3>
          <div>{['day','week','month'].map(k=><button key={k} aria-pressed={period===k} onClick={()=>group(k)}>
            {t('report'+k[0].toUpperCase()+k.slice(1))}</button>)}</div>
        </div>
        {report.series.length?<div className="impactBars" dir="ltr">
          {report.series.map(p=><div key={p.day}>
            {money(p.amount)}<i style={{height:Math.max(3,108*Number(p.amount)/peak)}}/>{p.day}
          </div>)}
        </div>:<p>{t('reportEmpty')}</p>}
      </div>}
      <div className="impactBox">
        <h3><Globe2 size={22}/>{t('mapTitle')}</h3>
        <p>{t('mapNote')}</p>
        <div className="impactMap">
          <WorldMap values={countries} label={t('mapTitle')} active={active} select={select}/>
          <div>
            {sorted.length?<><div className="impactList">
              {sorted.map(([code,item])=><button key={code} onClick={()=>select(code)} aria-pressed={active===code}>
                <span>{item.name} ({item.count})</span>{money(item.amount)}
              </button>)}
            </div>
            {report.regions.filter(r=>(r.country||'')===active).map(r=>
              <p key={r.campaign}>{title(r.campaign)} · {r.count} × · {money(r.amount)}</p>)}</>:<p>{t('reportEmpty')}</p>}
          </div>
        </div>
      </div>
      <h3>{t('reportRecent')}</h3>
      {!report.recent.length&&<p>{t('reportEmpty')}</p>}
      {report.recent.map(r=><div className="line" key={r.hash}>
        <span>{title(r.campaign)} · {s.date(r.date)}</span><strong>{money(r.amount)}</strong>{link(r.hash)}
      </div>)}
    </>}
  </div>
}
