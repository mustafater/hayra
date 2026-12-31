'use client'
import {useState} from 'react'
import {ChevronDown,Info,ChevronRight,RotateCcw,FlaskConical,Clock3} from 'lucide-react'
import {Navbar} from '@/components/Navbar'
import {Footer} from '@/components/Footer'
import {useSession} from '@/components/use-session'
import {scenarios,simulation,type Scenario} from '@/lib/simulator'
import {relations,xlm,stroops,type Relative} from '@/lib/shares'

type Role=Relative['relation']
const colors=['#097967','#de9d3f','#79ab92','#6897b8','#95629a','#bc614b']
export default function Simulator(){
  const s=useSession()
  const {t,url,lang}=s
  const [amount,setAmount]=useState('300')
  const [roles,setRoles]=useState<(Role|'')[]>(['son','daughter'])
  const [scenario,choose]=useState<Scenario>('payment')
  const [step,move]=useState(0)
  const timeline=scenarios[scenario]
  const [day,event]=timeline[step]
  const format=(n:number)=>new Intl.NumberFormat(lang,{maximumFractionDigits:7}).format(n)
  const display=(n:string)=>format(Number(xlm(BigInt(n))))+' XLM'
  let plan:ReturnType<typeof simulation>=[],error=''
  const selected=roles.filter(r=>r!=='')
  const pending=selected.length!==roles.length
  if(pending) error=t('simPendingRole')
  else try{plan=simulation(amount,selected)}catch(e){error=t((e as Error).message)}
  const total=error?0:Number(stroops(amount.replace(',','.')))
  const released=step===timeline.length-1
  const family=event==='gift'||event==='inherited'
  return <><Navbar {...s}/><main className="portal"><div className="wrap sim">
    <small><FlaskConical size={16}/> {t('simBadge')}</small>
    <h2>{t('simTitle')}</h2><p>{t('simIntro')}</p>
    <div className="simTabs">{(Object.keys(scenarios) as Scenario[]).map(k=>
      <button key={k} aria-pressed={k===scenario} onClick={()=>{choose(k);move(0)}}>{t('sim_'+k)}</button>)}</div>
    <div className="simLayout">
      <article>
        <h3>{t('simPlan')}</h3>
        <label>{t('simAmount')}<input inputMode="decimal" maxLength={14} value={amount} onChange={e=>{move(0);setAmount(e.target.value)}}/></label>
        <div className="simFamily"><h4>{t('Aile ve paylar')}</h4>
          <p className="simFamilyHelp" id="sim-family-help"><Info size={19} aria-hidden="true"/>{t('simFamilyHelp')}</p>
          {roles.map((r,i)=><div className="simRow" key={i}>
            <i style={{background:colors[i%colors.length]}}/>
            <div className="simRelation">
            <select autoFocus={!r} required aria-describedby="sim-family-help" aria-label={t('Aile bireyi')+' '+(i+1)} value={r}
              onChange={e=>{move(0);setRoles(roles.map((x,j)=>j===i?e.target.value as Role:x))}}>
              <option value="" disabled>{t('simChooseRole')}</option>
              {relations.map(v=><option key={v} value={v}>{t('family_'+v)}</option>)}
            </select>
            <ChevronDown size={24} strokeWidth={2.6} aria-hidden="true"/>
            </div>
            <bdi>{plan[i]?display(plan[i].stroops):'—'}</bdi>
            <button disabled={roles.length===1} aria-label={t('simRemove')+' '+(i+1)}
              onClick={()=>{move(0);setRoles(roles.filter((_,j)=>j!==i))}}>×</button>
          </div>)}
          <button className="hash" disabled={pending||roles.length>=12} onClick={()=>{move(0);setRoles([...roles,''])}}>+ {t('simAddMember')}</button>
        </div>
        {error?<p role={pending?'status':'alert'}>{error}</p>:<>
          <div className="simBar">{plan.map((p,i)=><i key={i} style={{background:colors[i%colors.length],flex:Number(p.stroops)/total}}/>)}</div>
          <p>{t('simHint')}</p>
        </>}
      </article>
      <article>
        <div className="simRow"><Clock3 size={19}/><b>{t('simDay')} {format(day)}</b>
          <button className="simReset" onClick={()=>move(0)}><RotateCcw size={15}/> {t('simReset')}</button></div>
        <ol>{timeline.map(([d,key],i)=><li key={key} aria-current={step===i?'step':undefined}>
          <button disabled={!!error} onClick={()=>move(i)}><span>{i+1}</span>
            <strong>{t(key.startsWith('sim')?key:'escrow_'+key)}</strong><bdi>{t('simDay')} {format(d)}</bdi>
          </button></li>)}</ol>
        {!error&&<div className="simResult" role="status" key={event}>
          <span>{t(!released?'escrow_held':family?'Aile ve paylar':event==='completed'?'escrow_completed':'escrow_refunded')}</span>
          <strong><bdi>{format(total/1e7)} XLM</bdi></strong>
          {family&&plan.map((p,i)=><div key={i}>{t('family_'+p.relation)} · <bdi>{display(p.stroops)}</bdi></div>)}
        </div>}
        <button className="simNext" disabled={!!error} onClick={()=>move(released?0:step+1)}>
          {t(released?'simReset':'simNext')}<ChevronRight size={19}/></button>
      </article>
    </div>
    <p>{t('escrowTerms')}</p>
  </div></main><Footer t={t} url={url}/></>
}
