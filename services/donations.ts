import {db, random, json, fail, context} from '../lib/accounts'
import {NextRequest} from 'next/server'
import {Memo, Keypair, Networks, TransactionBuilder, Operation, Asset, Horizon, Transaction, BASE_FEE, StrKey} from '@stellar/stellar-sdk'
import {quote, matches, consent} from '../lib/domain.mjs'

const net=Networks.TESTNET
const server=new Horizon.Server('https://horizon-testnet.stellar.org')
function account(s:string){return typeof s==='string'&&StrKey.isValidEd25519PublicKey(s)}
const recipient=process.env.STELLAR_RECIPIENT||''
import {translate as t} from '../lib/i18n'
type Context=Awaited<ReturnType<typeof context>>

export async function donations(req:NextRequest,b:Record<string,any>,ctx:Context){
 const {user,admin,profile,addresses,googleId,devMail}=ctx
 const wallet=profile?.primary||''
 if(!user)return fail('Üyelik ve giriş gerekli.',401)
 if(['access','check','submit','decide','suspend','advance'].includes(b.action)&&typeof b.id!=='string')return fail('Kayıt seçin.')
 const legacy={memberId:null,wallet:{in:addresses}}
 if(b.action==='mine'){
 const rows=await db.donation.findMany({where:{OR:[{memberId:user.id},legacy]},include:{requests:{where:{memberId:user.id}}},orderBy:{created:'desc'}})
 return json(rows.map(({requests,...d})=>{
 const state=requests[0]?.state
 if(!d.memberId&&d.consent&&state!=='approved')return {id:d.id,created:d.created,amount:d.amount,stage:d.stage,expires:d.expires,locked:true,state,history:[]}
 return {...d,legacy:!d.memberId,history:(Array.isArray(d.history)?d.history:[]).map((h:any)=>({date:h.date,stage:h.stage}))}
 }))
 }
 if(b.action==='access'){
 const d=await db.donation.findFirst({where:{...legacy,id:b.id,stage:{gte:0}}})
 if(!d?.consent)return fail('Talep uygun değil.',403)
 await db.disclosure.upsert({where:{memberId_donationId:{memberId:user.id,donationId:d.id}},create:{memberId:user.id,donationId:d.id},update:{}})
 return json({ok:true})
 }
 if(b.action==='prepare'){
 if(!wallet||!addresses.includes(wallet))return fail('Önce cüzdan bağlayın.')
 if(b.address&&b.address!==wallet)return fail('Varsayılan cüzdan değişti.')
 if(typeof b.id!=='string')return fail('Kampanya seçin.')
 if(!account(recipient)||wallet===recipient||recipient===process.env.ADMIN_WALLET)return fail('Kurumun farklı bir Testnet hesabı tanımlanmalı.')
 const c=await db.campaign.findUnique({where:{id:b.id},include:{translations:true}})
 if(!c?.active)return fail('Kampanya kapalı.')
 let q
 try{q=quote(c,b)}catch(e){return fail((e as Error).message)}
 if(q.amount!==b.expected)return fail('Tutar değişti. Sayfayı yenileyin.')
 const a=await server.loadAccount(wallet)
 await server.loadAccount(recipient)
 const tx=new TransactionBuilder(a,{networkPassphrase:net,fee:BASE_FEE})
 .addMemo(Memo.text(random().slice(0,22))).addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount:q.amount})).setTimeout(180).build()
 const hash=tx.hash().toString('hex')
 const id=random()
 await db.donation.create({data:{id,memberId:user.id,wallet,hash,recipient,...q,country:c.country,dispatchCountry:c.dispatchCountry,title:c.translations.find(x=>x.locale===b.lang)?.title||c.title,campaign:c.id,consent:c.proxy?t(b.lang,consent):null,consentLocale:c.proxy?b.lang:null,expires:new Date(Date.now()+180000)}})
 return json({id,xdr:tx.toXDR(),fee:Number(tx.fee)/1e7,recipient,amount:q.amount})
 }
 if(b.action==='submit' && recipient && recipient===process.env.ADMIN_WALLET)return fail('Yönetici ve bağış adresi aynı olamaz.',503)
 if(b.action==='submit'||b.action==='check'){
 const d=await db.donation.findFirst({where:{id:b.id,OR:[{memberId:user.id,wallet:{in:addresses}},legacy]}})
 const wallet=d?.wallet||""
 if(!d)return fail('Kayıt bulunamadı.')
 if(!d.memberId&&b.action==='submit')return fail('Eski işlem gönderilemez.',403)
 if(d.stage>=0)return json({hash:d.hash})
 if(b.action==='submit'){
 if(d.recipient!==recipient||d.recipient===process.env.ADMIN_WALLET)return fail('Alıcı değişti. Yeni işlem oluşturun.')
 const tx=new Transaction(b.xdr,net)
 if(tx.hash().toString('hex')!==d.hash||!tx.signatures.some(s=>Keypair.fromPublicKey(wallet).verify(tx.hash(),s.signature())))return fail('İşlem veya imza eşleşmiyor.')
 try{await server.submitTransaction(tx)}catch{/* A timeout can follow a successful transfer. Reconcile by hash. */}
 }
 try{
 const tx=await server.transactions().transaction(d.hash).call()
 const ops=await server.operations().forTransaction(d.hash).call()
 if(!matches(d,tx,ops.records[0]))return fail('Ödeme bilgileri uyuşmuyor.')
 await db.donation.updateMany({where:{id:d.id,stage:-1},data:{stage:0,history:[{stage:0,date:new Date().toISOString()}]}})
 return json({hash:d.hash})
 }catch{return fail('Ödeme doğrulanamadı. Bakiyeyi ve ağı kontrol edin. Tekrar ödeme yapmadan Bağışlarım üzerinden sorgulayın.',409)}
 }
 return fail('Geçersiz istek')
}
