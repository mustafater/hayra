import {isCountry} from '../lib/countries'
import {db, json, fail, context} from '../lib/accounts'
import {NextRequest} from 'next/server'

const recipient=process.env.STELLAR_RECIPIENT||''
type Context=Awaited<ReturnType<typeof context>>

export async function campaigns(req:NextRequest,b:Record<string,any>,ctx:Context){
 const {user,admin,profile,addresses,googleId,devMail}=ctx
 const wallet=profile?.primary||''
 if(b.action==='home'){
 const campaigns=await db.campaign.findMany({include:{translations:true},orderBy:{id:'asc'}})
 const [rows,[stats]]=await Promise.all([db.donation.findMany({take:12,where:{stage:{gte:0}},select:{amount:true,hash:true,created:true},orderBy:{created:'desc'}}),db.$queryRaw<{total:string,size:number}[]>`SELECT coalesce(sum(amount::numeric),0)::text AS total,count(*)::int AS size FROM "Donation" WHERE stage>=0`])
 return json({campaigns:campaigns.filter(c=>admin||c.active),wallet,admin,adminWallet:ctx.adminWallet,profile,googleId,devMail:devMail&&!await db.mailConfig.count(),recipient,total:Number(stats.total).toFixed(7),size:stats.size,recent:rows})
 }
 if(!admin)return fail('Yetki gerekli.',403)
 if(b.action==='campaign'){
 if(typeof b.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(b.id)||!b.title?.trim()||b.title.length>70||!b.description?.trim()||b.description.length>250)return fail('Kampanya bilgilerini kontrol edin.')
 const price=b.proxy?Number(b.price):null
 if(b.proxy&&(!Number.isInteger(price)||Number(price)<1||Number(price)>100000))return fail('Geçersiz fiyat.')
 if(b.country!=null&&!isCountry(b.country))return fail('Kampanya bilgilerini kontrol edin.')
 if(b.dispatchCountry!=null&&!isCountry(b.dispatchCountry))return fail('Kampanya bilgilerini kontrol edin.')
 const data={country:b.country,dispatchCountry:b.dispatchCountry,title:b.title.trim(),description:b.description.trim(),active:!!b.active,price,proxy:!!b.proxy,shares:!!b.proxy&&!!b.shares}
 const translations=['en','es','ar'].map(locale=>{
 const x=b.translations?.find((v:any)=>v.locale===locale)
 return {locale,title:String(x?.title||'').trim(),description:String(x?.description||'').trim()}
 }).filter(x=>x.title||x.description)
 if(translations.some(x=>x.title.length>70||x.description.length>250))return fail('Kampanya bilgilerini kontrol edin.')
 await db.campaign.upsert({where:{id:b.id},create:{id:b.id,...data,translations:{create:translations}},
 update:{...data,...(Array.isArray(b.translations)?{translations:{deleteMany:{},create:translations}}:{})}})
 return json({ok:true})
 }
 return fail('Geçersiz istek')
}
