/// <reference types="vite/client" />
import {it,expect,vi,beforeAll,afterAll,afterEach} from 'vitest'
import {NextRequest} from 'next/server'
import {Keypair,Networks,Transaction,Account,Horizon} from '@stellar/stellar-sdk'
import {db,digest,random,origin} from '../lib/accounts'
import {checks,columns,projectLinks} from '../lib/insights'
import {paths,reads} from '../lib/endpoints'
import * as insights from '../app/api/admin/insights/[section]/route'
import * as gmail from '../app/api/admin/mail/google/callback/route'
import {GET as health} from '../app/api/health/route'
import {GET as flag} from '../app/api/flags/[code]/route'
import {GET as report} from '../app/api/transparency/route'
import {GET as pdf} from '../app/api/certificates/[certificateId]/pdf/route'
import {GET as certificate} from '../app/api/certificates/[certificateId]/route'
import {POST as notify} from '../app/api/notifications/route'
import * as reviews from '../app/api/reviews/route'
import {legacy} from '../services/legacy'

const owner=random(), member=random(), admin=random(), campaign=random().slice(0,20)
const donor=Keypair.random(), wallet=donor.publicKey(), recipient=Keypair.random().publicKey()
const memberCookie='hayra='+member, adminCookie='hayra-admin='+admin
function req(cookie='',data?:unknown,path='/api'){
  return new NextRequest(origin+path,{headers:{cookie,origin,'content-type':'application/json'},
    method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)})
}
const section=(section:string)=>({params:Promise.resolve({section})})
const get=(name:string)=>insights.GET(req(adminCookie,undefined,'/api?days=7'),section(name))
const post=(name:string,data:unknown)=>insights.POST(req(adminCookie,data),section(name))
const routes=import.meta.glob<{GET?:(r:NextRequest)=>Promise<Response>,POST?:(r:NextRequest)=>Promise<Response>}>('../app/api/**/route.ts')

beforeAll(async()=>{
  if(!process.env.HAYRA_TEST_ADMIN_SECRET||process.env.LOCAL_MAIL!=='1')throw Error('QA only')
  vi.stubEnv('STELLAR_RECIPIENT',recipient)
  await db.member.create({data:{id:owner,email:owner+'@example.invalid',name:'QA',primary:wallet,locale:'es',
    wallets:{create:{address:wallet}}}})
  const expires=new Date(Date.now()+600000)
  await db.token.createMany({data:[
    {id:digest(member),memberId:owner,kind:'member',wallet,expires},
    {id:digest(admin),kind:'admin-session',wallet:process.env.ADMIN_WALLET!,expires}
  ]})
})
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
afterAll(async()=>{
  vi.unstubAllEnvs()
  if(!process.env.HAYRA_TEST_ADMIN_SECRET)return
  await db.token.deleteMany({where:{id:{in:[digest(member),digest(admin)]}}})
  await db.feedback.deleteMany({where:{wallet}})
  await db.donation.deleteMany({where:{campaign}})
  await db.campaign.deleteMany({where:{id:campaign}})
  await db.linkedWallet.deleteMany({where:{address:wallet}})
  await db.member.deleteMany({where:{id:owner}})
})

it('binds every named endpoint to its HTTP method and rejects cross-origin writes',async()=>{
  for(const [action,path] of Object.entries(paths)){
    const route=await routes['../app/api/'+path+'/route.ts']()
    if(reads.includes(action)){
      const res=await route.GET!(req())
      expect(res.status,path).toBe(action==='home'?200:action==='mailStats'?403:401)
    }else{
      const r=req(adminCookie,{action:'home'})
      r.headers.set('origin','https://other.invalid')
      expect((await route.POST!(r)).status,path).toBe(403)
    }
  }
})
it('honors member language on old links and restricts local flag files',async()=>{
  expect((await legacy(req(memberCookie,undefined,'/hesabim'))).headers.get('Location')).toBe('/es/account')
  const load=(code:string)=>flag(req(),{params:Promise.resolve({code})})
  expect((await load('../')).status).toBe(404)
  expect((await load('TR')).headers.get('Content-Type')).toBe('image/svg+xml')
  expect((await health()).status).toBe(200)
  vi.spyOn(db.campaign,'findFirst').mockRejectedValueOnce(Error())
  expect((await health()).status).toBe(503)
  expect((await report(req('',undefined,'/api?period=bad'))).status).toBe(400)
  expect((await report(req())).status).toBe(200)
})
it('ties Gmail callback script to a fresh nonce and requires admin for completion',async()=>{
  const response=gmail.GET()
  const nonce=(await response.text()).match(/nonce="([^"]+)"/)![1]
  expect(response.headers.get('Content-Security-Policy')).toContain("script-src 'nonce-"+nonce+"'")
  expect(await gmail.GET().text()).not.toContain(nonce)
  expect((await gmail.POST(req(memberCookie,{}))).status).toBe(403)
})
it('protects metrics and event streams and filters invalid sections',async()=>{
  expect((await insights.GET(req(memberCookie),section('metrics'))).status).toBe(403)
  expect((await insights.POST(req(memberCookie,{}),section('security'))).status).toBe(403)
  expect((await get('unknown')).status).toBe(404)
  expect((await (await get('metrics')).json()).series).toHaveLength(7)
  expect((await (await get('monitoring')).json()).stats.PostgreSQL).toMatch(/ms$/)
  expect((await (await get('events')).json()).events).toBeInstanceOf(Array)
  const stream=await get('stream')
  const reader=stream.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toContain('data: refresh')
  await reader.cancel()
})
it('validates evidence URLs, limits sizes and removes QA links',async()=>{
  for(const [name,item] of [['security',checks[0]],['project-status',projectLinks[0]]]){
    expect(await db.reviewEvidence.findUnique({where:{item}})).toBeNull()
    const link='https://example.invalid/'+owner
    for(const bad of ['http://example.invalid','https://user@example.invalid','https://']){
      expect((await post(name,{item,link:bad})).status).toBe(400)
    }
    expect((await post(name,{item,link})).status).toBe(200)
    expect((await (await get(name)).json()).proofs[item]).toBe(link)
    expect((await (await post(name,{item,link:''})).json()).count).toBe(1)
  }
  expect((await post('unknown',{})).status).toBe(400)
  expect((await post('security',{x:'a'.repeat(1000001)})).status).toBe(413)
})
it('deduplicates feedback and requires verification before completion',async()=>{
  const sheet=[columns,['QA',owner+'@example.invalid',wallet,4,5,'issue','idea','Yes']]
  for(const count of [1,0])expect(await (await post('feedback',{sheet})).json()).toEqual({count})
  const {rows}=await (await get('feedback')).json()
  const row=rows.find((r:{wallet:string})=>r.wallet===wallet)
  expect(row.issues).toBe('issue')
  const done={id:row.id,status:'done',commit:'https://github.com/mustafater/hayra/commit/abcdef0'}
  expect((await post('feedback',done)).status).toBe(400)
  expect((await post('feedback',{id:row.id,status:'verified'})).status).toBe(200)
  expect((await post('feedback',done)).status).toBe(200)
})

it('checks campaign prices, payment signatures, timeout reconciliation and private PDF access',async()=>{
  const {POST:save}=await import('../app/api/admin/campaigns/route')
  const {POST:prepare}=await import('../app/api/donations/prepare/route')
  const {POST:submit}=await import('../app/api/donations/submit/route')
  const {GET:mine}=await import('../app/api/donations/mine/route')
  const data={id:campaign,title:'Local QA',description:'Sample',active:true,country:'TR',
    translations:[{locale:'en',title:'English sample'}]}
  expect((await save(req(memberCookie,data))).status).toBe(403)
  for(const patch of [{country:'ZZ'},{dispatchCountry:'ZZ'},{proxy:true,price:-1},{title:''}]){
    expect((await save(req(adminCookie,{...data,...patch}))).status).toBe(400)
  }
  expect((await save(req(adminCookie,data))).status).toBe(200)
  const quote={id:campaign,amount:'2',expected:'2.0000000'}
  for(const patch of [{expected:'1'},{amount:'0'},{address:recipient},{id:'inactive-qa'}]){
    expect((await prepare(req(memberCookie,{...quote,...patch}))).status).toBe(400)
  }
  const proto=Horizon.Server.prototype
  vi.spyOn(proto,'loadAccount').mockImplementation(async address=>new Account(address,'12') as unknown as Horizon.AccountResponse)
  const send=vi.spyOn(proto,'submitTransaction').mockRejectedValue(Error('timeout'))
  const payment=await (await prepare(req(memberCookie,quote))).json()
  expect(payment.recipient).toBe(recipient)
  const {id,xdr}=payment
  const tx=new Transaction(xdr,Networks.TESTNET)
  const hash=tx.hash().toString('hex')
  const call=(xdr:string)=>submit(req(memberCookie,{id,xdr}))
  expect((await call(xdr)).status).toBe(400)
  expect(send).not.toHaveBeenCalled()
  tx.sign(donor)
  const confirmed={hash,successful:true,source_account:wallet,operation_count:1,created_at:new Date().toISOString()}
  const op={type:'payment',from:wallet,to:recipient,asset_type:'native',amount:quote.expected}
  const lookup=vi.fn().mockRejectedValueOnce(Error('unavailable')).mockResolvedValue(confirmed)
  vi.spyOn(proto,'transactions').mockReturnValue({transaction:()=>({call:lookup})} as unknown as ReturnType<typeof proto.transactions>)
  vi.spyOn(proto,'operations').mockReturnValue({forTransaction:()=>({call:async()=>({records:[op]})})} as unknown as ReturnType<typeof proto.operations>)
  expect((await call(tx.toXDR())).status).toBe(409)
  const {POST:check}=await import('../app/api/donations/check/route')
  op.to=wallet
  expect((await check(req(memberCookie,{id}))).status).toBe(400)
  op.to=recipient
  expect(await (await check(req(memberCookie,{id}))).json()).toEqual({hash})
  expect(await (await call(tx.toXDR())).json()).toEqual({hash})
  expect(send).toHaveBeenCalledTimes(1)
  expect((await (await mine(req(memberCookie))).json())[0]).toMatchObject({stage:0,hash})
  const params={params:Promise.resolve({certificateId:hash})}
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>Response.json(url.endsWith('operations')?{_embedded:{records:[op]}}:confirmed)))
  expect(await (await certificate(req('',undefined,'/api?lang=en'),params)).json()).toMatchObject({hash,title:'English sample',kind:'direct'})
  expect((await pdf(req(adminCookie),params)).status).toBe(401)
  const file=await pdf(req(memberCookie),params)
  expect(file.headers.get('Cache-Control')).toBe('private, no-store')
  expect(Buffer.from(await file.arrayBuffer()).subarray(0,4).toString()).toBe('%PDF')
  op.amount='1.0000000'
  expect((await pdf(req(memberCookie),params)).status).toBe(404)
  expect((await certificate(req(),params)).status).toBe(404)
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error()))
  expect((await certificate(req(),params)).status).toBe(503)
  expect((await pdf(req(memberCookie),params)).status).toBe(503)
})

it('keeps member ratings private, validates request size and rejects missing notices',async()=>{
  expect((await reviews.GET(req(adminCookie))).status).toBe(401)
  expect((await reviews.POST(req(adminCookie,{}))).status).toBe(401)
  expect((await reviews.POST(req(memberCookie,{note:'a'.repeat(8300)}))).status).toBe(413)
  expect((await reviews.POST(req(memberCookie,{rating:0}))).status).toBe(400)
  expect((await notify(req(adminCookie,{action:'refresh'}))).status).toBe(401)
  expect((await notify(req(memberCookie,{action:'read'}))).status).toBe(400)
  expect((await notify(req(memberCookie,{action:'preview',id:'missing'}))).status).toBe(404)
  expect((await notify(req(memberCookie,{action:'unknown',id:'missing'}))).status).toBe(400)
  for(const action of ['refresh','read']){
    expect(await (await notify(req(memberCookie,{action,id:'missing'}))).json()).toMatchObject({unread:0,rows:[]})
  }
  for(const post of [notify,reviews.POST]){
    const r=req(memberCookie,{})
    r.headers.delete('origin')
    expect((await post(r)).status).toBe(403)
  }
})

it('keeps private family details out of the admin draft list and requires an owner session',async()=>{
  const {POST:escrow}=await import('../app/api/escrow/route')
  const call=(cookie:string,data:unknown)=>escrow(req(cookie,data))
  const family=[{relation:'son',name:'Sample child',address:Keypair.random().publicKey(),email:''}]
  const draft={command:'save',campaign:'genel',amount:'5',expected:'5.0000000',accept:true,family}
  expect((await call('',draft)).status).toBe(401)
  expect((await call(adminCookie,draft)).status).toBe(400)
  expect((await call(memberCookie,{...draft,accept:false})).status).toBe(400)
  expect((await call(memberCookie,{...draft,family:[...family,...family]})).status).toBe(400)
  expect((await call(memberCookie,{...draft,expected:'1'})).status).toBe(400)
  expect((await call(memberCookie,{command:'list',admin:true})).status).toBe(403)
  const {id}=await (await call(memberCookie,draft)).json()
  expect(id).toMatch(/^[a-f0-9]{64}$/)
  try{
    const read=async(cookie:string)=>{
      const {rows}=await (await call(cookie,{command:'list'})).json()
      return rows.find((r:{id:string})=>r.id===id)
    }
    expect(await read(memberCookie)).toMatchObject({owner:true,family:[{name:'Sample child'}],state:'pending'})
    expect(await read(adminCookie)).toMatchObject({owner:false,family:[]})
    expect((await call(memberCookie,{command:'document',hash:random(),id})).status).toBe(403)
  }finally{
    await db.escrowNotice.deleteMany({where:{escrowId:id}})
    await db.escrow.delete({where:{id}})
  }
})
