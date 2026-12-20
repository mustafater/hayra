import tr from '../locales/tr.json'
import en from '../locales/en.json'
import es from '../locales/es.json'
import ar from '../locales/ar.json'
export const languages=['tr','en','es','ar'] as const
export type Lang=typeof languages[number]
export function locale(value:unknown):Lang{
 return languages.includes(value as Lang)?value as Lang:'tr'
}
export function preferred(account?:string|null,cookie?:string,accept?:string|null):Lang{
 const browser=(accept||'').split(',').map(v=>{const [tag,q]=v.trim().toLowerCase().split(';q=');return {key:tag.split('-')[0],q:Number(q??1)}}).filter(x=>x.q>0).sort((a,b)=>b.q-a.q)
 return locale([account,cookie,...browser.map(x=>x.key)].find(x=>x===locale(x)))
}
const dict:Record<Lang,Record<string,string>>={tr,en,es,ar}
export function translate(lang:string,key:string){
 const entries=dict[locale(lang)]
 if(Object.hasOwn(entries,key))return entries[key]
 if(Object.hasOwn(entries,key.trim()))return key.replace(key.trim(),entries[key.trim()])
 const wait=key.match(/^(Yeni (?:kod|test) için) (\d+) saniye bekleyin\.$/)
 if(wait)return entries[wait[1]]+' '+wait[2]+' '+entries['saniye bekleyin.']
 if(key.startsWith('Gmail, ')&&key.includes(' adresine gönderilen'))return entries['Gmail,']+' '+key.split(' ')[1]+' '+entries['adresine gönderilen test iletisini kabul etti. Teslimi alıcının gelen kutusundan kontrol edin.']
 return key
}