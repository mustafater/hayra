import {PrismaClient} from '@prisma/client'
import {NextRequest,NextResponse} from 'next/server'
import {randomBytes,createHash,createHmac,randomInt,scrypt,timingSafeEqual} from 'node:crypto'
import {reserve,deliver,mailKey,localMode} from './mail'
import {OAuth2Client} from 'google-auth-library'
import {origin} from './origin'
export {origin} from './origin'

const g=globalThis as typeof globalThis & {hayraDbV2?:PrismaClient}
export const db=g.hayraDbV2??=new PrismaClient()
export const random=()=>randomBytes(24).toString('hex')
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
export const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})
export const fail=(error:string,status=400)=>json({error},status)
const secure={httpOnly:true,secure:origin.startsWith('https:'),sameSite:'lax' as const,path:'/'}
const googleId=process.env.GOOGLE_CLIENT_ID||''
export const devMail=localMode
const expires=(seconds:number)=>new Date(Date.now()+seconds*1000)
const normalize=(v:unknown)=>typeof v==='string'?v.trim().toLowerCase():''
const credential=(v:unknown)=>typeof v==='string'&&v.length>=12&&v.length<=128
function derive(password:string,salt:string){
 return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864},(error,hash)=>error?reject(error):resolve(hash)))
}
async function hashPassword(pass:string){
 const salt=random()
 return salt+'.'+(await derive(pass,salt)).toString('hex')
}
export function context(req:NextRequest){
 return sessionContext(req.cookies.get('hayra')?.value,req.cookies.get('hayra-admin')?.value)
}
export async function sessionContext(secret?:string,adminSecret?:string){
 const key=digest(secret||'')
 const session=secret?await db.token.findFirst({where:{id:key,kind:'member',expires:{gt:new Date()}},include:{member:{include:{wallets:true}}}}):null
 const user=session?.member&&!session.member.suspended?session.member:null
 const wallet=process.env.ADMIN_WALLET
 const adminSession=adminSecret&&wallet?await db.token.findFirst({where:{id:digest(adminSecret),kind:'admin-session',wallet,expires:{gt:new Date()},memberId:null}}):null
 const adminWallet=adminSession?.wallet||null
 const admin=!!adminWallet
 const addresses=user?.wallets.map(w=>w.address)||[]
 const canAdmin=!!wallet&&session?.wallet===wallet&&addresses.includes(wallet)
 const profile=user?{name:user.name,email:user.email,id:user.id,theme:user.theme,primary:user.primary,addresses,google:!!user.google,canAdmin}:null
 return {key,user,admin,adminWallet,addresses,profile,googleId,devMail,signedWallet:session?.wallet||''}
}
type Ctx=Awaited<ReturnType<typeof context>>
async function start(id:string,key:string,wallet=''){
 const secret=random()
 await db.$transaction([db.token.deleteMany({where:{id:key,kind:'member'}}),db.token.create({data:{kind:'member',id:digest(secret),memberId:id,wallet,expires:expires(3600)}})])
 const res=json({ok:true})
 res.cookies.set('hayra',secret,{...secure,maxAge:3600})
 return res
}
export async function walletLogin(address:string,ctx:Ctx,loginMember:string|null){
 const linked=await db.linkedWallet.findUnique({where:{address},include:{member:true}})
 if(linked?.member.suspended)return fail('Hesap askıya alınmış.',403)
 if(loginMember!==(ctx.user?.id||null))return fail('Oturum değişti. Yeniden imzalayın.',401)
 if(ctx.user){
  if(linked&&linked.memberId!==ctx.user.id)return fail('Cüzdan başka bir hesaba bağlı.',409)
  if(!linked)await db.$transaction(async tx=>{
   await tx.linkedWallet.create({data:{memberId:ctx.user!.id,address}})
   await tx.member.updateMany({where:{id:ctx.user!.id,primary:null},data:{primary:address}})
  })
  if(address===process.env.ADMIN_WALLET||address===process.env.HAYRA_REVIEWER)return start(ctx.user.id,ctx.key,address)
  return json({ok:true})
 }
 if(linked)return start(linked.memberId,ctx.key,address)
 const proof=random()
 await db.token.create({data:{id:digest(proof),wallet:address,kind:'proof',expires:expires(1800)}})
 const res=json({enroll:true,address})
 res.cookies.set('enroll',proof,{...secure,maxAge:1800})
 return res
}
type Pending={lang?:string,name:string,proof:string,password:string,skip:boolean}
const challengeKind=(purpose:string)=>'otp-'+purpose
const codeHash=(id:string,code:string)=>createHmac('sha256',mailKey()).update('otp:'+id+':'+code).digest('hex')
async function issue(email:string,purpose:string,data:Pending,memberId:string|null){
 const configured=await db.mailConfig.count()
 const local=devMail&&!configured
 if(!configured&&!local&&(!process.env.SMTP_URL||!process.env.MAIL_FROM))return fail('mailUnavailable',503)
 const wait=await reserve(db,digest('otp:'+purpose+':'+email))
 if(wait)return fail('Yeni kod için '+wait+' saniye bekleyin.',429)
 const browser=random(),id=digest(browser),kind=challengeKind(purpose)
 const code=randomInt(1000000).toString().padStart(6,'0')
 const payload={...data,hash:codeHash(id,code)}

 if(!data.skip){
  try{await deliver(db,email,purpose,code,data.lang)}
  catch{return fail('Kod gönderimi doğrulanamadı. Bir dakika sonra yeniden deneyin.',503)}
 }
 await db.$transaction(async tx=>{
  await tx.token.deleteMany({where:{wallet:email,kind:{in:[kind,purpose,...(purpose==='reset'?['resetGrant']:[])]}}})
  await tx.token.create({data:{id,kind,memberId,wallet:email,expires:expires(600),payload}})
 })
 const res=json({sent:true,purpose,local})
 res.cookies.set(kind,browser,{...secure,maxAge:600})
 return res
}
async function checkCode(req:NextRequest,b:Record<string,string>,key:string){
 const purpose=b.purpose
 if(!['reset','verify'].includes(purpose))return fail('İşlem türü geçersiz.')
 const kind=challengeKind(purpose)
 const id=digest(req.cookies.get(kind)?.value||'')
 const token=await db.token.findFirst({where:{id,kind,expires:{gt:new Date()}}})
 if(!token)return fail('Kodun süresi doldu veya tarayıcı değişti. İşlemi yeniden başlatın.')
 const data=token.payload as Pending&{hash:string}
 if(b.action==='resend')return issue(token.wallet,purpose,data,token.memberId)
 if(token.attempts>=5)return fail('Deneme hakkınız bitti. Yeni kod isteyin.',429)
 if(typeof b.code!=='string'||!/^\d{6}$/.test(b.code))return fail('6 rakam girin.')
 if(data.skip||!timingSafeEqual(Buffer.from(data.hash,'hex'),Buffer.from(codeHash(id,b.code),'hex'))){
  await db.token.updateMany({where:{id,kind,attempts:{lt:5}},data:{attempts:{increment:1}}})
  return fail(token.attempts>=4?'Deneme hakkınız bitti. Yeni kod isteyin.':'Kod hatalı. Tekrar deneyin.')
 }
 const grant=random()
 const result=await db.$transaction(async tx=>{
  const consumed=await tx.token.deleteMany({where:{id,kind,expires:{gt:new Date()},attempts:{lt:5}}})
  if(!consumed.count)return null
  if(purpose==='reset'){
   if(!token.memberId)return null
   await tx.token.create({data:{id:digest(grant),memberId:token.memberId,wallet:token.wallet,kind:'resetGrant',expires:expires(600)}})
   return {id:token.memberId}
  }
  return tx.member.create({data:{email:token.wallet,name:data.name,password:data.password||null,primary:data.proof||null,wallets:data.proof?{create:{address:data.proof}}:undefined}})
 })
 if(!result)return fail('Bu kod artık kullanılamıyor.')
 const res=purpose==='reset'?json({verified:true}):await start(result.id,key)
 if(purpose==='reset')res.cookies.set('resetGrant',grant,{...secure,maxAge:600})
 else res.cookies.delete('enroll')
 res.cookies.delete(kind)
 return res
}
async function limited(key:string,max:number){
 const wallet=digest(key)
 const n=await db.token.count({where:{wallet,kind:'rate',expires:{gt:new Date()}}})
 if(n>=max)return true
 await db.token.create({data:{id:random(),kind:'rate',wallet,expires:expires(600)}})
 return false
}
export async function auth(req:NextRequest,b:Record<string,string>,ctx:Ctx){
 const {key,user}=ctx
 const email=normalize(b.email)
 const proofId=digest(req.cookies.get('enroll')?.value||'')
 if(b.action==='logout'){
  await db.token.deleteMany({where:{id:{in:[key,proofId]}}})
  const res=json({ok:true});res.cookies.delete('hayra');res.cookies.delete('enroll');return res
 }
 if(['signup','forgot','password'].includes(b.action)){
  if(!/^[^\s@,<>;:]+@[^\s@,<>;:]+\.[^\s@,<>;:]+$/.test(email)||email.length>254)return fail('Geçerli bir e-posta adresi girin.')
  if(b.action==='password'&&await limited(b.action+email,10))return fail('Çok sayıda deneme yaptınız. 10 dakika bekleyin.',429)
  const u=await db.member.findUnique({where:{email}})
  if(b.action==='password'){
   const [salt,stored]=u?.password?.split('.')||[random(),'00'.repeat(64)]
   const valid=timingSafeEqual(await derive(String(b.password||'').slice(0,128),salt),Buffer.from(stored,'hex'))
   if(!valid||!u?.password||!credential(b.password))return fail('E-posta veya şifre hatalı.',401)
   if(u.suspended)return fail('Hesap askıya alınmış.',403)
   return start(u.id,key)
  }
  const reset=b.action==='forgot'
  if(!reset&&u)return fail('Mevcut hesabınıza giriş yapıp yeni yöntemi Hesabım bölümünden bağlayın.',409)

  const proof=b.enroll?await db.token.findFirst({where:{id:proofId,kind:'proof',expires:{gt:new Date()}}}):null
  if(!reset&&b.enroll&&!proof)return fail('Cüzdan imzası geçersiz veya süresi dolmuş.')
  const name=[b.first,b.last].map(v=>typeof v==='string'?v.trim():'')
  if(!reset&&name.some(v=>!v||v.length>70))return fail('Ad ve soyad gerekli.')
  if(!reset&&!proof&&!credential(b.password))return fail('Şifre 12–128 karakter olmalı.')
  return issue(email,reset?'reset':'verify',{
   lang:b.lang||"tr",name:reset?'':name.join(' '),proof:reset?'':proof?.wallet||'',skip:reset&&(!u||u.suspended),
   password:reset||proof?'':await hashPassword(b.password)
  },u?.id||null)
 }
 if(b.action==='verify'||b.action==='resend')return checkCode(req,b,key)
 if(b.action==='reset'){
  if(!credential(b.password))return fail('Şifre 12–128 karakter olmalı.')
  const id=digest(req.cookies.get('resetGrant')?.value||'')
  const grant=await db.token.findFirst({where:{id,kind:'resetGrant',expires:{gt:new Date()}}})
  if(!grant?.memberId)return fail('Şifre yenileme kodunu tekrar doğrulayın.')
  const memberId=grant.memberId
  const password=await hashPassword(b.password)
  const saved=await db.$transaction(async tx=>{
   const consumed=await tx.token.deleteMany({where:{id,kind:'resetGrant',expires:{gt:new Date()}}})
   if(!consumed.count)return false
   await tx.token.deleteMany({where:{memberId}})
   await tx.member.update({where:{id:memberId},data:{password}})
   return true
  })
  if(!saved)return fail('İstek geçersiz.')
  const res=json({reset:true});res.cookies.delete('resetGrant');res.cookies.delete('hayra');return res
 }
 if(b.action==='googleNonce'&&googleId){
  const nonce=random()
  const res=json({nonce})
  res.cookies.set('googleProof',digest(nonce+key),{...secure,maxAge:300})
  return res
 }
 if(b.action==='google'&&googleId){
  let g
  try{g=(await new OAuth2Client(googleId).verifyIdToken({idToken:b.credential,audience:googleId})).getPayload()}catch{return fail('Google kimliği doğrulanamadı.',401)}
  if(!g?.email_verified||!g.email||!g.sub||!g.nonce||digest(g.nonce+key)!==req.cookies.get('googleProof')?.value)return fail('Google oturumu geçersiz.',401)
  const addr=normalize(g.email)
  const linked=await db.member.findUnique({where:{google:g.sub}})
  if(linked?.suspended)return fail('Hesap askıya alınmış.',403)
  if(user){
   if(user.email!==addr||user.google&&user.google!==g.sub||linked&&linked.id!==user.id)return fail('Mevcut hesabınızla aynı Google e-postasını seçin.')
   await db.member.update({where:{id:user.id},data:{google:g.sub}})
   const res=json({ok:true});res.cookies.delete('googleProof');return res
  }
  if(!linked&&await db.member.findUnique({where:{email:addr}}))return fail('Önce mevcut hesabınıza giriş yapın. Ardından Hesabım üzerinden Google hesabınızı bağlayın.',409)
  const member=linked||await db.member.create({data:{google:g.sub,email:addr,name:g.name||addr}})
  const res=await start(member.id,key);res.cookies.delete('googleProof');return res
 }
 if(user&&b.action==='theme'&&['light','dark','system'].includes(b.theme)){
  await db.member.update({where:{id:user.id},data:{theme:b.theme}})
  return json({ok:true})
 }
 if(user&&b.action==='primary'&&ctx.addresses.includes(b.address)){
  await db.member.update({where:{id:user.id},data:{primary:b.address}})
  return json({ok:true})
 }
 return null
}
