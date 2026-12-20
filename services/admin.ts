import {db, json, fail, context} from '../lib/accounts'
import {NextRequest} from 'next/server'
import {consent, stages} from '../lib/domain.mjs'

import {translate as t} from '../lib/i18n'
type Context=Awaited<ReturnType<typeof context>>

export async function admin(req:NextRequest,b:Record<string,any>,ctx:Context){
 const {user,adminWallet}=ctx
 if(!adminWallet)return fail('Yetki gerekli.',user?403:401)
 if(['access','check','submit','decide','suspend','advance'].includes(b.action)&&typeof b.id!=='string')return fail('Kayıt seçin.')
 const actor=adminWallet
 if(b.action==='donations')return json({rows:await db.donation.findMany({where:{stage:{gte:0}},orderBy:{created:'desc'}}),members:[],requests:[]})
 if(['admin','members','requests'].includes(b.action)){
 const [rows,members,requests]=await Promise.all([
 db.donation.findMany({where:{stage:{gte:0}},orderBy:{created:'desc'}}),
 db.member.findMany({select:{id:true,name:true,email:true,created:true,suspended:true,wallets:true,primary:true},orderBy:{created:'desc'}}),
 b.action==="members"?[]:db.disclosure.findMany({orderBy:{created:'desc'}})])
 return json({rows,members,requests})
 }
 if(b.action==='suspend'){
 const m=await db.member.findUnique({where:{id:b.id},include:{wallets:true}})
 if(!m||typeof b.value!=='boolean'||user?.id===m.id||m.wallets.some(w=>w.address===actor))return fail('İşlem yapılamıyor.')
 await db.$transaction([
 db.member.update({where:{id:m.id},data:{suspended:b.value}}),
 db.token.deleteMany({where:{memberId:m.id}}),
 db.adminEvent.create({data:{memberId:m.id,actor,action:b.value?'suspend':'activate'}})])
 return json({ok:true})
 }
 if(b.action==='decide'){
 if(!['approved','rejected'].includes(b.state)||b.state==='approved'&&b.checked!==true)return fail('Kimlik ve bağış eşleşmesini doğrulayın.')
 const result=await db.disclosure.updateMany({where:{id:b.id,state:'pending',...(user?{memberId:{not:user.id}}:{}),member:{wallets:{none:{address:actor}}}},data:{state:b.state,decided:new Date(),actor}})
 return result.count?json({ok:true}):fail('Talep sonuçlandı veya kendi talebiniz.')
 }
 if(b.action==='advance'){
 const d=await db.donation.findUnique({where:{id:b.id}})
 if(!d?.consent||d.stage<0||d.stage!==b.stage||d.stage>=stages.length-1)return fail('Durum geçersiz.')
 const history=[...(Array.isArray(d.history)?d.history:[]),{date:new Date().toISOString(),stage:d.stage+1,actor}]
 const updated=await db.donation.updateMany({where:{id:d.id,stage:d.stage},data:{stage:d.stage+1,history}})
 return updated.count?json({ok:true}):fail('Durum değişti.')
 }
 return fail('Geçersiz istek')
}
