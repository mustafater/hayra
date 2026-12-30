import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {isCountry} from '@/lib/countries'

export async function GET(_:Request,{params}:{params:Promise<{code:string}>}){
  const {code}=await params
  if(!isCountry(code))return new Response(null,{status:404})
  const flag=await readFile(join(process.cwd(),'node_modules/country-flag-icons/3x2',code+'.svg'))
  return new Response(new Uint8Array(flag),{headers:{
    'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox"
  }})
}
