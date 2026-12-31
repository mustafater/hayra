import {it,expect,vi} from 'vitest'
import {PDFDocument} from 'pdf-lib'
import jsQR from 'jsqr'
import {db,random,digest} from '../lib/accounts'
import {transparency} from '../services/transparency'
import {certificate} from '../services/certificates'
import {certificatePdf,qrMatrix} from '../services/certificate-pdf'
import {languages} from '../lib/i18n'
import {isCountry} from '../lib/countries'

it('validates destinations and rejects reversed or impossible date ranges',async()=>{
  expect(isCountry('TR')).toBe(true)
  expect(isCountry('ZZ')).toBe(false)
  for(const query of ['from=2026-02-30','from=2026-03-02&to=2026-03-01','period=year']){
    expect(await transparency(new URLSearchParams(query))).toBeNull()
  }
})

it.each(languages)('creates one PDF page and a readable %s QR code',async(lang)=>{
  const data={hash:'a'.repeat(64),date:'2026-12-30T17:07:07Z',amount:'1.0000000',title:'İyilik · مساعدة',kind:'direct'}
  const origin='https://example.org'
  const pdf=await PDFDocument.load(certificatePdf(data,lang,origin))
  expect(pdf.getPageCount()).toBe(1)
  const url=origin+'/'+lang+'/verify/'+data.hash
  const qr=qrMatrix(url)
  const size=(qr.size+8)*5
  const pixels=new Uint8ClampedArray(size*size*4).fill(255)
  for(let y=20;y<size-20;y++)for(let x=20;x<size-20;x++){
    const index=(y*size+x)*4
    if(qr.get(Math.floor(y/5)-4,Math.floor(x/5)-4)) pixels.fill(0,index,index+3)
  }
  expect(jsQR(pixels,size,size)?.data).toBe(url)
})

it('counts each funded escrow once, excludes drafts and keeps personal data private',async()=>{
  if(!process.env.HAYRA_TEST_ADMIN_SECRET)throw Error('Isolated test runner required')
  const campaign=random().slice(0,20),wallet=random(),hash=digest(random())
  const direct={id:random(),hash,amount:'1.0000001',stage:0,wallet,campaign,country:'TR',dispatchCountry:'ES',
    recipient:random(),name:'PRIVATE',expires:new Date(),count:1,title:'Test',memberId:random()}
  try{
    await db.donation.create({data:direct})
    await db.donation.create({data:{...direct,id:random(),hash:digest(random()),stage:-1}})
    for(const state of ['held','completed','draft','refunded','inherited','disputed']){
      await db.escrow.create({data:{id:random(),campaign,donor:wallet,state,owner:random(),amount:'2',
        contract:random(),encrypted:'PRIVATE',consent:random(),ledger:8,
        operations:{create:['deposit','confirm_completion'].map(action=>({
          action,hash:digest(random()),status:'SUCCESS',actor:wallet,expires:new Date()
        }))}}})
    }
    const report=await transparency(new URLSearchParams({campaign,period:'month'}))
    expect(report?.totals).toEqual({total:'11.0000001',paid:'3.0000001',held:'4',refunded:'2',family:'2',donors:1,members:0,count:6})
    expect(report?.regions).toHaveLength(2)
    expect(report?.regions.find(row=>row.country==='TR')?.dispatchCountry).toBe('ES')
    expect(report?.recent).toHaveLength(2)
    expect(JSON.stringify(report)).not.toContain(wallet)
    expect(JSON.stringify(report)).not.toContain('PRIVATE')
    const fetch=vi.fn()
    vi.stubGlobal('fetch',fetch)
    expect(await certificate('invalid','tr')).toBeNull()
    expect(await certificate(hash,'tr',{user:{id:'other'}} as never)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    const tx={hash,source_account:wallet,operation_count:1,successful:true,created_at:new Date().toISOString()}
    const op={type:'payment',from:wallet,to:direct.recipient,amount:direct.amount,asset_type:'native'}
    fetch.mockImplementation(async(url:string)=>Response.json(url.endsWith('operations')?{_embedded:{records:[op]}}:tx))
    const result=await certificate(hash,'en')
    expect(result?.hash).toBe(hash)
    expect(result).not.toHaveProperty('wallet')
    op.amount='100'
    expect(await certificate(hash,'tr')).toBeNull()
    tx.successful=false
    expect(await certificate(hash,'tr')).toBeNull()
  }finally{
    vi.unstubAllGlobals()
    await db.escrowOp.deleteMany({where:{escrow:{campaign}}})
    await db.escrow.deleteMany({where:{campaign}})
    await db.donation.deleteMany({where:{campaign}})
  }
})
