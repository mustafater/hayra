import 'dotenv/config'
import {test,expect,vi} from 'vitest'
import nodemailer from 'nodemailer'
import {NextRequest} from 'next/server'
import {POST} from '../app/api/route'
import {db,random,origin,devMail,digest} from '../lib/accounts'
import {Keypair,Networks,Transaction} from '@stellar/stellar-sdk'
import fs from 'node:fs'
function client(){
 const cookies=new Map<string,string>()
 async function post(action:string,body={},status=200,browserOrigin=origin){
 const req=new NextRequest(origin+'/api',{method:'POST',headers:{origin:browserOrigin,'content-type':'application/json'},body:JSON.stringify({action,...body})})
 for(const [k,v] of cookies)req.cookies.set(k,v)
 const res=await POST(req)
 for(const c of res.cookies.getAll())cookies.set(c.name,c.value)
 const data=await res.json()
 expect(res.status,data.error).toBe(status)
 return data
 }
 async function sign(key:Keypair){
 const tx=new Transaction((await post('challenge',{address:key.publicKey()})).xdr,Networks.TESTNET)
 tx.sign(key)
 return post('login',{xdr:tx.toXDR()})
 }
 async function signAdmin(key:Keypair){
  const tx=new Transaction((await post('adminChallenge',{address:key.publicKey()})).xdr,Networks.TESTNET)
  tx.sign(key)
  return post('adminLogin',{xdr:tx.toXDR()})
 }
 return {post,sign,signAdmin,cookies}
}
test('Ayrı yönetici oturumu, süreli imza ve güvenli SMTP kurulumu',async()=>{
 const key=Keypair.random(),other=Keypair.random(),owner=client(),guest=client()
 vi.stubEnv('ADMIN_WALLET',key.publicKey())
 vi.stubEnv('SMTP_URL','')
 const form={name:'HAYRA',host:'smtp.gmail.com',port:465,email:'hayra-'+random()+'@gmail.com',secret:'a'.repeat(16)}
 expect(await db.mailConfig.count()).toBe(0)
 const verify=vi.fn().mockResolvedValue(true)
 const sendMail=vi.fn().mockResolvedValue({accepted:['test@example.invalid']})
 vi.spyOn(nodemailer,'createTransport').mockReturnValue({verify,sendMail} as any)
 async function challenge(){
  return new Transaction((await owner.post('adminChallenge',{address:key.publicKey()})).xdr,Networks.TESTNET)
 }
 try{
  await guest.post('admin',{},401)
  await guest.post('campaign',{},403)
  await guest.post('mailSave',form,403)
  await guest.post('adminChallenge',{address:other.publicKey()},403)
  await guest.sign(key)
  await guest.post('admin',{},401) // A normal wallet proof is not an admin session.
  await guest.post('mailVerify',form,403)
  let tx=await challenge()
  const unsigned=tx.toXDR()
  await owner.post('adminLogin',{xdr:unsigned},401)
  await owner.post('adminLogin',{xdr:'malformed'},401)
  tx.sign(other)
  await owner.post('adminLogin',{xdr:tx.toXDR()},401)
  const wrongNetwork=new Transaction(unsigned,Networks.PUBLIC)
  wrongNetwork.sign(key)
  await owner.post('adminLogin',{xdr:wrongNetwork.toXDR()},401)
  tx=new Transaction(unsigned,Networks.TESTNET)
  tx.sign(key)
  await guest.post('adminLogin',{xdr:tx.toXDR()},401)
  await db.token.updateMany({where:{kind:'admin-challenge',wallet:key.publicKey()},data:{expires:new Date(0)}})
  await owner.post('adminLogin',{xdr:tx.toXDR()},401)
  tx=await challenge()
  tx.sign(key)
  const proof=tx.toXDR()
  await owner.post('adminLogin',{xdr:proof})
  await owner.post('adminLogin',{xdr:proof},401)
  const home=await owner.post('home')
  expect(home).toMatchObject({admin:true,adminWallet:key.publicKey(),profile:null,wallet:''})
  const session=await db.token.findUniqueOrThrow({where:{id:digest(owner.cookies.get('hayra-admin')!)}})
  expect(session.kind).toBe('admin-session')
  expect(session.memberId).toBeNull()
  expect(await db.member.count()).toBe(0)
  await owner.post('mine',{},401)
  await owner.post('prepare',{},401)
  await owner.post('admin')
  expect((await owner.post('mailStats')).local).toBe(true)
  await owner.post('mailVerify',form)
  expect(await db.mailConfig.count()).toBe(0)
  verify.mockRejectedValueOnce(new Error())
  await owner.post('mailSave',form,400)
  expect(await db.mailConfig.count()).toBe(0)
  await owner.post('mailSave',form)
  const saved=await db.mailConfig.findUniqueOrThrow({where:{id:1}})
  expect(saved.encrypted).not.toContain(form.secret)
  const stats=await owner.post('mailStats')
  expect(stats.config).not.toHaveProperty('encrypted')
  expect(stats.local).toBe(false)
  verify.mockRejectedValueOnce(new Error())
  await owner.post('mailSave',{...form,name:'Invalid'},400)
  expect(await db.mailConfig.findUnique({where:{id:1}})).toEqual(saved)
  await owner.post('mailTest',{recipient:'test@example.invalid'})
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({to:'test@example.invalid'}))
  await owner.post('adminLogout')
  await owner.post('admin',{},401)
  await owner.post('mailStats',{},403)
  expect((await owner.post('home')).admin).toBe(false)
  expect(await db.token.findUnique({where:{id:session.id}})).toBeNull()
  await owner.signAdmin(key)
  await db.token.updateMany({where:{kind:'admin-session',wallet:key.publicKey()},data:{expires:new Date(0)}})
  await owner.post('admin',{},401)
  await owner.signAdmin(key)
  vi.stubEnv('ADMIN_WALLET',other.publicKey())
  await owner.post('admin',{},401)
 }finally{
  vi.restoreAllMocks();vi.unstubAllEnvs()
  await db.mailConfig.deleteMany({where:{email:form.email}})
  await db.mailLimit.deleteMany({where:{id:'test'}})
  await db.token.deleteMany({where:{wallet:{in:[key.publicKey(),other.publicKey()]}}})
 }
})
test('Üyelik, imzalı yönetim, eski vekâlet gizliliği ve askıya alma',async()=>{
 expect(devMail).toBe(true)
 expect(await db.mailConfig.count()).toBe(0)
 const a=client(),u=client(),key=Keypair.random(),owner=Keypair.random(),second=Keypair.random()
 const id=random(),email=id+'@example.invalid',adminEmail='a'+email,password=random()
 const wallet=key.publicKey()
 vi.stubEnv('ADMIN_WALLET',owner.publicKey())
 function token(addr:string,kind='verify'){
 const file=fs.readdirSync('.local-mail').find(f=>{const text=fs.readFileSync('.local-mail/'+f,'utf8');return text.startsWith(addr+'\n')&&text.includes('Doğrulama kodunuz: ')})!
 const path='.local-mail/'+file
 const code=fs.readFileSync(path,'utf8').split('Doğrulama kodunuz: ')[1].split('\n')[0]
 fs.unlinkSync(path)
 return code
 }
 try{
 await a.sign(owner)
 await a.post('signup',{first:'Test',last:'Admin',email:adminEmail,enroll:true})
 await a.post('verify',{code:token(adminEmail),purpose:'verify'})
 await a.post('admin',{},403)
 await a.sign(owner)
 await a.post('admin',{},403)
 await a.signAdmin(owner)
 expect((await a.post('mailStats')).local).toBe(true)
 await a.post('mailSave',{email:'fake@gmail.com',host:'invalid.example',name:'HAYRA',port:465},400)
 await u.post('signup',{first:'Test',last:'Üye',email,password})
 const t=token(email)
 await client().post('verify',{code:t,purpose:'verify'},400)
 await u.post('resend',{purpose:'verify'},429)
 await u.post('verify',{code:t,purpose:'reset'},400)
 await u.post('verify',{code:t,purpose:'verify'})
 await u.post('verify',{code:t,purpose:'verify'},400)
 await u.post('theme',{theme:'dark'})
 const adminMember=await db.member.findUniqueOrThrow({where:{email:adminEmail}})
 const selfId=id+'-self'
 await db.donation.create({data:{id:selfId,wallet:owner.publicKey(),title:'test',campaign:'adak',amount:'1',count:1,name:'SELF',consent:'SECRET',hash:selfId,recipient:random(),stage:0,expires:new Date()}})
 await a.post('access',{id:selfId})
 const selfRequest=await db.disclosure.findUniqueOrThrow({where:{memberId_donationId:{memberId:adminMember.id,donationId:selfId}}})
 await a.post('decide',{id:selfRequest.id,state:'approved',checked:true},400)
 await a.post('suspend',{id:adminMember.id,value:true},400)
 await a.post('adminLogout')
 expect((await a.post('home')).profile.id).toBe(adminMember.id)
 await a.post('admin',{},403)
 await a.signAdmin(owner)
 await a.post('logout')
 expect((await a.post('home')).profile).toBeNull()
 await a.post('admin')
 await a.post('suspend',{id:adminMember.id,value:true},400)
 await a.post('decide',{id:selfRequest.id,state:'approved',checked:true},400)
 await u.post('locale',{lang:'es'})
 await u.post('logout')
 await u.post('password',{email,password})
 expect((await u.post('home')).profile.theme).toBe('dark')
 expect((await db.member.findUniqueOrThrow({where:{email}})).locale).toBe('es')
 await u.sign(key);await u.sign(second)
 await u.post('primary',{address:second.publicKey()})
 expect((await u.post('home')).wallet).toBe(second.publicKey())
 await u.post('admin',{},403)
 for(const action of ['mailSave','mailTest','mailVerify','mailStats'])await u.post(action,{},403)
 await db.donation.create({data:{id,wallet,title:'test',campaign:'adak',amount:'1',count:1,name:'PRIVATE',consent:'SECRET',hash:id,recipient:random(),stage:0,expires:new Date()}})
 const rows=await u.post('mine')
 expect(rows[0].locked).toBe(true)
 expect(JSON.stringify(rows)).not.toMatch(/PRIVATE|SECRET/)
 await u.post('access',{id})
 const r=(await a.post('admin')).requests.find((v:any)=>v.donationId===id)
 await a.post('decide',{id:r.id,state:'approved'},400)
 await a.post('decide',{id:r.id,state:'approved',checked:true})
 expect((await u.post('mine'))[0].name).toBe('PRIVATE')
 await a.post('suspend',{id:r.memberId,value:true})
 await u.post('mine',{},401)
 await u.post('password',{email,password},403)
 await a.post('suspend',{id:r.memberId,value:false})
 await u.post('forgot',{email})
 const resetCode=token(email)
 await client().post('verify',{purpose:'reset',code:resetCode},400)
 await u.post('reset',{password:id},400)
 await u.post('verify',{purpose:'reset',code:resetCode})
 await u.post('reset',{password:id})
 await u.post('reset',{password:id},400)
 await u.post('password',{email,password:id})
 }finally{
 await db.mailLimit.deleteMany({where:{id:{in:[email,adminEmail].flatMap(e=>['reset','verify'].map(p=>digest('otp:'+p+':'+e)))}}})
 const ids=(await db.member.findMany({where:{email:{in:[email,adminEmail]}}})).map(m=>m.id)
 const memberId={in:ids}
 await db.disclosure.deleteMany({where:{donationId:{in:[id,id+'-self']}}})
 await db.donation.deleteMany({where:{id:{in:[id,id+'-self']}}})
 await db.adminEvent.deleteMany({where:{memberId}})
 await db.linkedWallet.deleteMany({where:{memberId}})
 await db.token.deleteMany({where:{OR:[{memberId},{wallet:{in:[email,adminEmail,owner.publicKey()]}}]}})
 await db.member.deleteMany({where:{id:memberId}})
 vi.unstubAllEnvs()
 }
},30000)
test('Kod sınırları, yeniden gönderim ve süre sonu',async()=>{
 expect(devMail).toBe(true)
 expect(await db.mailConfig.count()).toBe(0)
 const u=client(),email=random()+'@example.invalid',purpose='verify'
 const id=digest('otp:verify:'+email)
 function readCode(){
  const f=fs.readdirSync('.local-mail').find(f=>fs.readFileSync('.local-mail/'+f,'utf8').startsWith(email+'\n'))!
  const path='.local-mail/'+f
  const code=fs.readFileSync(path,'utf8').split('Doğrulama kodunuz: ')[1].slice(0,6)
  fs.unlinkSync(path)
  return code
 }
 try{
 await u.post('signup',{first:'Test',last:'Hesap',email,password:random()})
 const code=readCode()
 for(let i=0;i<5;i++)await u.post('verify',{purpose,code:code==='000000'?'111111':'000000'},400)
 await u.post('verify',{purpose,code},429)
 await db.mailLimit.update({where:{id},data:{times:[Date.now()-61000]}})
 await u.post('resend',{purpose})
 const second=readCode()
 if(second!==code)await u.post('verify',{purpose,code},400)
 await db.mailLimit.update({where:{id},data:{times:[1,2,3,4].map(n=>Date.now()-n*61000)}})
 await u.post('resend',{purpose},429)
 await db.token.updateMany({where:{wallet:email},data:{expires:new Date(0)}})
 await u.post('verify',{purpose,code:second},400)
 }finally{
 await db.token.deleteMany({where:{wallet:email}})
 await db.mailLimit.deleteMany({where:{id}})
 }
})

test('Emanet taslağı şifrelidir ve üyeler arası erişim kapalıdır',async()=>{
 const {POST:escrowPost}=await import('../app/api/escrow/route')
 const donor=Keypair.random().publicKey()
 const owner=await db.member.create({data:{email:random()+'@example.invalid',name:'Test',primary:donor,wallets:{create:{address:donor}}}})
 const secret=random()
 await db.token.create({data:{id:digest(secret),memberId:owner.id,kind:'member',wallet:donor,expires:new Date(Date.now()+60000)}})
 async function send(data:object,cookie=secret){
  const request=new NextRequest(origin+'/api/escrow',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)})
  request.cookies.set('hayra',cookie)
  return escrowPost(request)
 }
 const family=[{name:'Test Person',address:Keypair.random().publicKey(),email:'test@example.invalid',relation:'son'}]
 const input={command:'save',family,campaign:'genel',amount:'10',expected:'10.0000000',accept:true}
 expect((await send(input,'bad')).status).toBe(401)
 expect((await send({...input,accept:false})).status).toBe(400)
 const result=await send(input)
 expect(result.status).toBe(200)
 const {id}=await result.json()
 const row=await db.escrow.findUniqueOrThrow({where:{id}})
 expect(row.encrypted).not.toContain(family[0].address)
 expect((await (await send({command:'list'})).json()).rows[0].family[0].address).toBe(family[0].address)
 expect((await send({command:'list',admin:true})).status).toBe(403)
 const other=random()
 await db.token.create({data:{id:digest(other),member:{create:{email:random()+'@example.invalid',name:'Other'}},kind:'member',wallet:'',expires:new Date(Date.now()+60000)}})
 expect((await send({command:'sync',id},other)).status).toBe(403)
})

test('Testnet emanet imzası ve RPC durum eşlemesi',async()=>{
 const {POST:post}=await import('../app/api/escrow/route')
 const chain=await import('../lib/escrow-chain')
 const {Account,StrKey,nativeToScVal,xdr}=await import('@stellar/stellar-sdk')
 const key=Keypair.random(),donor=key.publicKey(),recipient=Keypair.random().publicKey()
 const secret=random()
 const person=await db.member.create({data:{email:random()+'@example.invalid',name:'Test',primary:donor,wallets:{create:{address:donor}}}})
 await db.token.create({data:{id:digest(secret),memberId:person.id,kind:'member',wallet:donor,expires:new Date(Date.now()+60000)}})
 async function send(body:object){
  const req=new NextRequest(origin+'/api/escrow',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
  req.cookies.set('hayra',secret)
  return post(req)
 }
 try{
  vi.stubEnv('HAYRA_ESCROW_ID',StrKey.encodeContract(Buffer.alloc(32,11)))
  vi.stubEnv('HAYRA_REVIEWER',Keypair.random().publicKey())
  vi.stubEnv('STELLAR_RECIPIENT',Keypair.random().publicKey())
  vi.stubEnv('ADMIN_WALLET',Keypair.random().publicKey())
  const family=[{name:'Recipient',relation:'son',address:recipient,email:''}]
  const {id}=await (await send({command:'save',campaign:'genel',family,accept:true,amount:'10',expected:'10.0000000'})).json()
  const d=await db.escrow.findUniqueOrThrow({where:{id}})
  vi.spyOn(chain.server,'getAccount').mockImplementation(async a=>new Account(a,'1'))
  vi.spyOn(chain.server,'prepareTransaction').mockImplementation(async t=>t as Transaction)
  const config=chain.settings()!
  const scMap=(record:Record<string,ReturnType<typeof nativeToScVal>>)=>xdr.ScVal.scvMap(
   Object.entries(record).map(([key,val])=>new xdr.ScMapEntry({key:xdr.ScVal.scvSymbol(key),val})))
  const settings=scMap(Object.fromEntries(Object.entries(config).map(([k,v])=>[k,chain.address(v)])))
  const state=scMap({state:xdr.ScVal.scvSymbol('draft'),donor:chain.address(donor),amount:nativeToScVal(100000000n,{type:'i128'}),
    consent:chain.bytes(d.consent),plan:chain.parameters(d,'create_donation',donor,[{...family[0],relation:'son',units:2,stroops:'100000000'}],d.consent)[3]})
  vi.spyOn(chain.server,'simulateTransaction').mockResolvedValueOnce({transactionData:{},latestLedger:10,result:{retval:settings}} as never)
   .mockResolvedValue({transactionData:{},latestLedger:11,result:{retval:state}} as never)
  vi.spyOn(chain.server,'getTransaction').mockResolvedValue({status:'SUCCESS'} as never)
  const submit=vi.spyOn(chain.server,'sendTransaction').mockResolvedValue({status:'PENDING'} as never)
  const res=await send({command:'prepare',method:'create_donation',id,accept:true,consentHash:d.consent})
  expect(res.status).toBe(200)
  const tx=new Transaction((await res.json()).xdr,Networks.TESTNET)
  expect((await send({command:'submit',id,xdr:tx.toXDR()})).status).toBe(403)
  tx.sign(key)
  for(let n=0;n<2;n++)expect((await send({command:'submit',id,xdr:tx.toXDR()})).status).toBe(200)
  expect(submit).toHaveBeenCalledTimes(1)
  expect((await db.escrow.findUniqueOrThrow({where:{id}})).state).toBe('draft')
 }finally{vi.restoreAllMocks();vi.unstubAllEnvs()}
})

test('Gmail API connects once to the signed admin and submits registration mail via HTTPS',async()=>{
 const {googleMail}=await import('../services/google-mail')
 const key=Keypair.random(),owner=client()
 vi.stubEnv('ADMIN_WALLET',key.publicKey())
 const mock=vi.fn()
 vi.stubGlobal('fetch',mock)
 const sender='test-'+random()+'@gmail.com'
 const email=random()+'@example.invalid'
 const grant={access_token:random(),refresh_token:random(),scope:'https://www.googleapis.com/auth/gmail.send'}
 const credentials={clientId:'1234-test.apps.googleusercontent.com',clientSecret:random(),lang:'en'}
 async function call(start:boolean,data:any,signed=true){
 const req=new NextRequest(origin+'/api/admin/mail/google/'+(start?'start':'callback'),{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)})
 if(signed)req.cookies.set('hayra-admin',owner.cookies.get('hayra-admin')!)
 return googleMail(req,start)
 }
 try{
 expect(await db.mailConfig.count()).toBe(0)
 await owner.signAdmin(key)
 expect((await call(true,credentials,false)).status).toBe(403)
 const {url}=await (await call(true,credentials)).json()
 const u=new URL(url)
 expect(u.hostname).toBe('accounts.google.com')
 expect(url).not.toContain(credentials.clientSecret)
 expect(u.searchParams.get('code_challenge_method')).toBe('S256')
 const auth={state:u.searchParams.get('state'),code:random()}
 expect((await call(false,auth,false)).status).toBe(403)
 expect((await call(false,{...auth,state:random()})).status).toBe(400)
 mock.mockResolvedValueOnce(Response.json(grant)).mockResolvedValueOnce(Response.json({email:sender,email_verified:true}))
 expect(await (await call(false,auth)).json()).toEqual({path:'/en/admin/mail?gmail=ok'})
 expect((await call(false,auth)).status).toBe(400)
 const saved=await db.mailConfig.findUniqueOrThrow({where:{id:1}})
 expect(saved.encrypted).not.toContain(grant.refresh_token)
 expect(JSON.stringify(await owner.post('mailStats'))).not.toContain(saved.encrypted)
 const retry=new URL((await (await call(true,credentials)).json()).url)
 mock.mockResolvedValueOnce(Response.json({error:'invalid_grant'},{status:400}))
 expect((await (await call(false,{...auth,state:retry.searchParams.get('state')})).json()).path).toContain('error')
 expect(await db.mailConfig.findUnique({where:{id:1}})).toEqual(saved)
 mock.mockResolvedValueOnce(Response.json(grant)).mockResolvedValueOnce(Response.json({id:random()}))
 const registration=await client().post('signup',{email,first:'Test',last:'Member',password:random()})
 expect(registration.sent).toBe(true)
 expect(registration.local).toBe(false)
 expect(mock.mock.calls.at(-1)?.[0]).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send')
 const mime=Buffer.from(JSON.parse(mock.mock.calls.at(-1)?.[1].body).raw,'base64url').toString()
 expect(mime).toContain(email)
 expect(mime).toContain(sender)
 for(const part of ['multipart/alternative','text/plain','text/html','Content-ID: <mark@hayra>','image/png']){
  expect(mime).toContain(part)
 }
 }finally{
 vi.unstubAllGlobals()
 vi.unstubAllEnvs()
 await db.mailConfig.deleteMany({where:{email:sender}})
 await db.token.deleteMany({where:{wallet:{in:[email,key.publicKey()]}}})
 }
})

test('Yönetici imzası yalnızca isteğin başlatıldığı yerel portta geçerlidir',async()=>{
 const key=Keypair.random(), session=client()
 const forwarded='http://localhost:51292'
 vi.stubEnv('ADMIN_WALLET',key.publicKey())
 vi.stubEnv('HAYRA_LOCAL_BROWSER_PORT','51292')
 try{
  const address=key.publicKey()
  await session.post('adminChallenge',{address},403,'http://localhost:51293')
  const challenge=await session.post('adminChallenge',{address},200,forwarded)
  const tx=new Transaction(challenge.xdr,Networks.TESTNET)
  tx.sign(key)
  const signed={xdr:tx.toXDR()}
  await session.post('adminLogin',signed,401,origin)
  await session.post('adminLogin',signed,200,forwarded)
  await session.post('adminLogout',{},200,forwarded)
 }finally{vi.unstubAllEnvs()}
})
