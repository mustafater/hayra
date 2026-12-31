import {it,expect,vi,beforeEach,afterEach} from 'vitest'
import {Keypair,StrKey} from '@stellar/stellar-sdk'
import {NextRequest} from 'next/server'
import {randomBytes} from 'node:crypto'
import {db,origin,random} from '../lib/accounts'
import {deliver} from '../lib/mail'
import {prepareCall,server} from '../lib/escrow-chain'
import {reconcile,sync} from '../services/escrow'
import {POST as tick} from '../app/api/escrow/tick/route'
import {POST as monitor} from '../app/api/monitor/route'
import {writeFile} from 'node:fs/promises'

// Scope the mail queue to this fixture. Other tests can leave pending QA notices.
vi.mock('../lib/accounts',async original=>{
  const accounts=await original<typeof import('../lib/accounts')>()
  const scoped=accounts.db.$extends({query:{escrowNotice:{
    findMany({args,query}){
      args.where={...args.where,escrowId:id}
      return query(args)
    }
  }}})
  return {...accounts,db:scoped}
})
vi.mock('../services/escrow',()=>({sync:vi.fn(),reconcile:vi.fn(async()=>false)}))
vi.mock('../lib/escrow-chain',async original=>({
  ...await original<typeof import('../lib/escrow-chain')>(),
  prepareCall:vi.fn(),server:{sendTransaction:vi.fn()}
}))
vi.mock('../lib/mail',async original=>({
  ...await original<typeof import('../lib/mail')>(),deliver:vi.fn()
}))
vi.mock('node:fs/promises',async original=>({
  ...await original<typeof import('node:fs/promises')>(),mkdir:vi.fn(),writeFile:vi.fn()
}))

const token=random(),donor=Keypair.random(),owner=random(),id=random()
const contract=StrKey.encodeContract(randomBytes(32))
const request=(key=token)=>new NextRequest(origin+'/api/escrow/tick',{
  method:'POST',headers:{authorization:'Bearer '+key}
})
const run=async()=> (await tick(request())).json()
const day=86400000
beforeEach(async()=>{
  if(!process.env.HAYRA_TEST_ADMIN_SECRET||process.env.LOCAL_MAIL!=='1')throw Error('QA only')
  vi.stubEnv('HAYRA_CRON_TOKEN',token)
  vi.stubEnv('HAYRA_PREVIEW_ONLY','0')
  vi.stubEnv('HAYRA_ESCROW_ID','')
  vi.stubEnv('HAYRA_ESCROW_V2_ID',contract)
  vi.stubEnv('HAYRA_RELAYER_SECRET','')
  vi.stubEnv('STELLAR_RECIPIENT',Keypair.random().publicKey())
  vi.stubEnv('HAYRA_REVIEWER',Keypair.random().publicKey())
  await db.member.create({data:{id:owner,name:'QA',email:owner+'@example.invalid',locale:'tr'}})
  await db.escrow.create({data:{id,owner,contract,donor:donor.publicKey(),campaign:'qa',amount:'5',
    consent:random(),encrypted:'qa',ledger:1,state:'held',due:new Date(Date.now()+3*day)}})
})
afterEach(async()=>{
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  if(!process.env.HAYRA_TEST_ADMIN_SECRET)return
  await db.escrowNotice.deleteMany({where:{escrowId:id}})
  await db.escrowOp.deleteMany({where:{escrowId:id}})
  await db.escrow.deleteMany({where:{id}})
  await db.member.deleteMany({where:{id:owner}})
})
it('requires a worker token and records unhealthy probes without reaching the network',async()=>{
  vi.stubEnv('HAYRA_ESCROW_V2_ID','')
  vi.stubGlobal('fetch',vi.fn(async()=>Response.json({result:{status:'offline'}},{status:503})))
  for(const handler of [tick,monitor]){
    expect((await handler(request('wrong'))).status).toBe(403)
  }
  expect((await monitor(request())).status).toBe(200)
  expect(await db.healthSample.count({where:{kind:{in:['RPC','Horizon']},status:503}})).toBeGreaterThanOrEqual(2)
  expect(sync).not.toHaveBeenCalled()
})
it('renders HTML and text locally and fails closed on storage errors',async()=>{
  vi.stubEnv('HAYRA_PREVIEW_ONLY','1')
  expect((await run()).count).toBeGreaterThan(0)
  expect(writeFile).toHaveBeenCalledWith(expect.stringMatching(/\.html$/),expect.stringContaining('3 gün'),{mode:0o600})
  expect(writeFile).toHaveBeenCalledWith(expect.stringMatching(/\.txt$/),expect.stringContaining('3 gün'),{mode:0o600})
  vi.mocked(writeFile).mockRejectedValueOnce(Error('disk'))
  expect((await tick(request())).status).toBe(503)
  expect(sync).not.toHaveBeenCalled()
  expect(deliver).not.toHaveBeenCalled()
  expect(server.sendTransaction).not.toHaveBeenCalled()
})
it('reconciles stale operations and retries failed mail only after the lock expires',async()=>{
  const hash=random()
  await db.escrowOp.create({data:{hash,escrowId:id,actor:donor.publicKey(),action:'deposit',status:'sent',expires:new Date(0)}})
  vi.mocked(deliver).mockRejectedValueOnce(Error('offline'))
  expect(await run()).toEqual({errors:1})
  expect(reconcile).toHaveBeenCalledOnce()
  expect((await db.escrowOp.findUniqueOrThrow({where:{hash}})).status).toBe('unknown')
  await run()
  expect(deliver).toHaveBeenCalledOnce()
  await db.escrowNotice.updateMany({where:{escrowId:id},data:{retry:new Date(0)}})
  expect(await run()).toEqual({errors:0})
  await run()
  expect(deliver).toHaveBeenCalledTimes(2)
  expect(await db.escrowNotice.count({where:{escrowId:id,sent:{not:null}}})).toBe(1)
  expect(server.sendTransaction).not.toHaveBeenCalled()
})
it('only prepares distribution after expiry with a separate relayer',async()=>{
  await db.escrow.update({where:{id},data:{due:new Date(0),expires:new Date(0)}})
  expect(await run()).toEqual({errors:1})
  vi.stubEnv('HAYRA_RELAYER_SECRET',donor.secret())
  expect(await run()).toEqual({errors:1})
  expect(prepareCall).not.toHaveBeenCalled()
  const relayer=Keypair.random(),hash=randomBytes(32)
  vi.stubEnv('HAYRA_RELAYER_SECRET',relayer.secret())
  const tx={sign:vi.fn(),hash:()=>hash}
  vi.mocked(prepareCall).mockResolvedValueOnce(tx as unknown as Awaited<ReturnType<typeof prepareCall>>)
  expect(await run()).toEqual({errors:0})
  expect(tx.sign).toHaveBeenCalledOnce()
  expect(server.sendTransaction).toHaveBeenCalledWith(tx)
  expect(await db.escrowOp.findUnique({where:{hash:hash.toString('hex')}})).toMatchObject({
    actor:relayer.publicKey(),action:'distribute',status:'sent',escrowId:id
  })
})
