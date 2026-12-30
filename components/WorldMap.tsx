'use client'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import atlas from 'world-atlas/countries-110m.json'
import { numericToAlpha2 } from 'i18n-iso-countries'

const world=atlas as unknown as Topology<{countries:GeometryCollection}>
const path=geoPath(geoNaturalEarth1().scale(161).translate([450,250]))
const shapes=feature(world,world.objects.countries).features.map(f=>({
  code:f.id?numericToAlpha2(String(f.id)):undefined,d:path(f)||''
})).filter(f=>f.code!=='AQ')

export default function WorldMap({values,select,active,label}:{
  values:Map<string,{amount:number;name:string}>
  select:(code:string)=>void
  active:string
  label:string
}){
  const peak=Math.max(...Array.from(values,([k,v])=>k?v.amount:0))
  return <svg viewBox="0 0 900 454" aria-label={label} role="group">
    {shapes.map(({code,d},i)=>{
      const region=code&&values.get(code)
      if(!code||!region)return <path key={i} d={d} fill="currentColor" opacity=".14"/>
      const click=()=>select(code)
      return <path key={i} d={d} fill={active===code?'#c69238':'#078165'}
        fillOpacity={active===code?1:.4+.6*Math.sqrt(region.amount/peak)}
        role="button" aria-label={region.name} aria-pressed={active===code}
        tabIndex={0} onClick={click} onKeyDown={e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}
        }}><title>{region.name} · {region.amount} XLM</title></path>
    })}
  </svg>
}
