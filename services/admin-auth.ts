import {Account, BASE_FEE, Keypair, Networks, Operation, StrKey, Transaction, TransactionBuilder} from '@stellar/stellar-sdk'
import {NextRequest} from 'next/server'
import {db, digest, fail, json, origin, random} from '../lib/accounts'

const sessionCookie='hayra-admin'
const challengeCookie='hayra-admin-challenge'
const challengeKind='admin-challenge'
const sessionKind='admin-session'
const challengeSeconds=120
const sessionSeconds=3600
const cookieOptions={httpOnly:true,secure:origin.startsWith('https:')||process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/'}

export async function adminAuth(req:NextRequest,body:Record<string,unknown>){
 const requestOrigin=req.headers.get('origin')
 if(!requestOrigin)return fail('Geçersiz kaynak',403)
 const previousSession=digest(req.cookies.get(sessionCookie)?.value||'')
 const previousChallenge=digest(req.cookies.get(challengeCookie)?.value||'')
 if(body.action==='adminLogout'){
  await db.token.deleteMany({where:{OR:[{id:previousSession,kind:sessionKind},{id:previousChallenge,kind:challengeKind}]}})
  const response=json({ok:true})
  response.cookies.set(sessionCookie,'',{...cookieOptions,maxAge:0})
  response.cookies.set(challengeCookie,'',{...cookieOptions,maxAge:0})
  return response
 }

 const address=process.env.ADMIN_WALLET||''
 if(!StrKey.isValidEd25519PublicKey(address))return fail('Yönetici cüzdanı yapılandırılmamış.',503)
 if(body.action==='adminChallenge'){
  if(body.address!==address)return fail('Bu cüzdan yönetici olarak yetkilendirilmedi.',403)
  const secret=random()
  // The ephemeral source has no funds or signature. This challenge cannot be submitted as a payment.
  const transaction=new TransactionBuilder(new Account(Keypair.random().publicKey(),'0'),{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
   .addOperation(Operation.manageData({source:address,name:'HAYRA admin',value:Buffer.from(digest(requestOrigin+' '+random()),'hex')}))
   .setTimeout(challengeSeconds).build()
  await db.$transaction([
   db.token.deleteMany({where:{kind:challengeKind,OR:[{id:previousChallenge},{expires:{lte:new Date()}}]}}),
   db.token.create({data:{id:digest(secret),kind:challengeKind,wallet:address,expires:new Date(Date.now()+challengeSeconds*1000),
    payload:{hash:transaction.hash().toString('hex'),origin:requestOrigin}}})
  ])
  const response=json({xdr:transaction.toXDR()})
  response.cookies.set(challengeCookie,secret,{...cookieOptions,maxAge:challengeSeconds})
  return response
 }

 if(body.action==='adminLogin'){
  const challenge=await db.token.findFirst({where:{id:previousChallenge,kind:challengeKind,wallet:address,expires:{gt:new Date()}}})
  if(!challenge)return fail('Yönetici imza isteğinin süresi doldu veya kullanıldı. Tekrar giriş yapın.',401)
  const expected=challenge.payload as {hash?:string,origin?:string}|null
  if(typeof body.xdr!=='string'||expected?.origin!==requestOrigin)return fail('Yönetici imzası doğrulanamadı.',401)
  try{
   const transaction=new Transaction(body.xdr,Networks.TESTNET)
   if(transaction.hash().toString('hex')!==expected.hash||
    !transaction.signatures.some(signature=>Keypair.fromPublicKey(address).verify(transaction.hash(),signature.signature())))
    return fail('Yönetici imzası doğrulanamadı.',401)
  }catch{return fail('Yönetici imzası doğrulanamadı.',401)}
  const secret=random()
  const accepted=await db.$transaction(async tx=>{
   const consumed=await tx.token.deleteMany({where:{id:challenge.id,kind:challengeKind,wallet:address,expires:{gt:new Date()}}})
   if(!consumed.count)return false
   await tx.token.deleteMany({where:{id:previousSession,kind:sessionKind}})
   await tx.token.create({data:{id:digest(secret),kind:sessionKind,wallet:address,expires:new Date(Date.now()+sessionSeconds*1000)}})
   return true
  })
  if(!accepted)return fail('Yönetici imza isteğinin süresi doldu veya kullanıldı. Tekrar giriş yapın.',401)
  const response=json({ok:true})
  response.cookies.set(challengeCookie,'',{...cookieOptions,maxAge:0})
  response.cookies.set(sessionCookie,secret,{...cookieOptions,maxAge:sessionSeconds})
  return response
 }
 return fail('Geçersiz istek')
}
