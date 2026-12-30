'use client'
import {useRef,useState} from 'react'
import {Maximize, Minus, Plus, Pause, Play} from 'lucide-react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { numericToAlpha2 } from 'i18n-iso-countries'
import centers from '@/lib/centers.json'

const world=atlas as unknown as Topology<{countries:GeometryCollection}>
const projection=geoNaturalEarth1().scale(161).translate([450,250])
const path=geoPath(projection)
const shapes=feature(world,world.objects.countries).features.map(f=>({
  code:f.id?numericToAlpha2(String(f.id)):undefined,d:path(f)||''
})).filter(f=>f.code!=='AQ')

// Approximate country centres from world-countries (ODbL), not user coordinates.
type Point=[number,number]
function point(code:string):Point|undefined{
  const coords=centers[code as keyof typeof centers]
  if(coords)return projection(coords as Point)??undefined
}
function arc([x,y]:Point,[a,b]:Point){
  const lift=Math.min(130,Math.hypot(a-x,b-y)*.38)
  return 'M'+x+' '+y+' Q'+((x+a)/2+Math.sign(b-y)*lift*.48)+' '+Math.max(0,(y+b)/2-lift)+' '+a+' '+b
}
function clamp(n:number,max:number){return Math.max(0,Math.min(max,n))}
const initial={x:0,y:0,k:1}

export default function WorldMap({values,select,active,label,routes,fresh,t}:{
  values:Map<string,{amount:number;name:string}>
  select:(code:string)=>void
  active:string
  label:string
  routes:{from:string;to:string}[]
  fresh:string[]
  t:(key:string)=>string
}){
  const [view,setView]=useState(initial)
  const [paused,pause]=useState(false)
  const drag=useRef<{id:number;left:number;top:number;x:number;y:number}|undefined>(undefined)
  const moved=useRef(false)
  const {x,y,k}=view
  const peak=Math.max(0.0000001,...Array.from(values,([code,v])=>code?v.amount:0))
  function zoom(next:number){
    if(next===1)return setView(initial)
    const [cx,cy]=point(active)??[x+450/k,y+227/k]
    setView({k:next,x:clamp(cx-450/next,900-900/next),y:clamp(cy-227/next,454-454/next)})
  }
  return <div className={'atlas'+(paused?' paused':'')}>
    <div className="atlasTools">
      <button aria-label={t(paused?'mapPlay':'mapPause')} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
      <button aria-label={t('mapMinus')} disabled={k===1} onClick={()=>zoom(k/2)}><Minus/></button>
      <bdi>{k}×</bdi>
      <button aria-label={t('mapPlus')} disabled={k===8} onClick={()=>zoom(k*2)}><Plus/></button>
      <button aria-label={t('mapReset')} onClick={()=>zoom(1)}><Maximize/></button>
    </div>
    <svg className="atlasCanvas" style={{touchAction:k>1?'none':'pan-y',cursor:k>1?'grab':'auto'}}
      viewBox={[x,y,900/k,454/k].join(' ')} aria-label={label} role="group"
      onPointerDown={e=>{
        moved.current=false
        if(k>1&&e.isPrimary)drag.current={id:e.pointerId,left:e.clientX,top:e.clientY,x,y}
      }}
      onPointerMove={e=>{
        const start=drag.current
        if(!start||start.id!==e.pointerId)return
        const dx=e.clientX-start.left,dy=e.clientY-start.top
        if(Math.hypot(dx,dy)<4&&!moved.current)return
        moved.current=true
        e.currentTarget.setPointerCapture(e.pointerId)
        const ratio=900/e.currentTarget.getBoundingClientRect().width/k
        setView({k,x:clamp(start.x-dx*ratio,900-900/k),y:clamp(start.y-dy*ratio,454-454/k)})
      }}
      onPointerUp={()=>{drag.current=undefined}}
      onPointerCancel={()=>{drag.current=undefined}}>
      {shapes.map(({code,d},i)=>{
        const region=code&&values.get(code)
        if(!code||!region)return <path key={i} d={d} fill="currentColor" opacity=".15"/>
        return <path key={i} d={d} fill="#00755c" fillOpacity={.32+.68*Math.sqrt(region.amount/peak)}
          role="button" aria-label={region.name} aria-pressed={active===code}
          tabIndex={0} onClick={e=>{if(!moved.current||!e.detail)select(code)}} onKeyDown={e=>{
            if(e.key==='Enter'||e.key===' '){e.preventDefault();select(code)}
          }}><title>{region.name}{region.amount>0?' · '+region.amount+' XLM':''}</title></path>
      })}
      <g pointerEvents="none">
        {routes.map(({from,to})=>{
          const start=point(from),end=point(to)
          if(!start||!end||from===to)return null
          const line=arc(start,end)
          return <g key={from+to} opacity={to===active?1:.6}>
            <path d={line} className="flight" fill="none"/>
            <circle cx={start[0]} cy={start[1]} r={4/k} fill="#125e52" stroke="white" strokeWidth={1/k}/>
            <circle className="traveller" r={4/k} fill="#f0ad3a" stroke="white" strokeWidth={1.5/k}>
              <animateMotion dur="3.4s" repeatCount="indefinite" path={line}/>
            </circle>
          </g>
        })}
      </g>
      {Array.from(values.keys(),code=>{
        const pos=point(code)
        if(!pos)return null
        const color=active===code?'#dc9225':'#00745b'
        return <g key={code} transform={'translate('+pos.join(' ')+') scale('+(1/k)+')'}
          onClick={()=>{if(!moved.current)select(code)}} style={{cursor:'pointer'}}>
          <title>{values.get(code)?.name}</title>
          <circle r="14" fill="transparent"/>
          <circle className="beacon" r="7" fill={color}/>
          {fresh.includes(code)&&<circle className="newBeacon" r="9" fill="none" stroke="#ffae26" strokeWidth="2"/>}
          <circle r="6" fill={color} stroke="white" strokeWidth="2"/>
        </g>
      })}
    </svg>
    <div className="atlasKey"><span>{t('mapLow')}</span><i/><span>{t('mapHigh')}</span></div>
    <small><a href="https://github.com/mledoze/countries" rel="noreferrer" target="_blank">© world-countries · ODbL 1.0</a></small>
  </div>
}
