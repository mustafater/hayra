import {it,expect,vi} from 'vitest'
import {db,random} from '../lib/accounts'
import {simulation,scenarios} from '../lib/simulator'
import {reminder} from '../lib/reminders'
import {myReview,saveReview,reviewHistory} from '../services/reviews'
import {inbox,markRead,previewMail,refreshNotices} from '../services/notices'
import {transparency} from '../services/transparency'
import type {Escrow} from '@prisma/client'

const day=86400000
it('conserves seven decimals and flags unsupported family plans',()=>{
  expect(simulation('1,0000000',['son','daughter']).map(x=>x.stroops)).toEqual(['6666667','3333333'])
  expect(()=>simulation('50',['daughter'])).toThrow('Uzman')
  expect(()=>simulation('0',['son'])).toThrow()
  expect(scenarios.gift[2][0]).toBe(60)
  expect(scenarios.refund[1][0]).toBe(30)
  expect(scenarios.death[3][0]-scenarios.death[2][0]).toBe(14)
})
it.each([1,3,7])('reminds at each window with %i days remaining',n=>{
  const d={state:'held',due:new Date(30*day),expires:new Date(60*day)} as Escrow
  expect(reminder(d,(30-n)*day)).toBe('due'+n)
  expect(reminder(d,(60-n)*day)).toBe('gift'+n)
  expect(reminder({...d,state:'appeal',appeal:new Date(21*day)},(21-n)*day)).toBe('appeal'+n)
})
it('restricts inbox operations to the owner, deduplicates reminders and renders offline mail',async()=>{
  if(!process.env.HAYRA_TEST_ADMIN_SECRET)throw Error('QA only')
  const owner=random(),id=random()
  await db.escrow.create({data:{owner,id,contract:random(),campaign:'qa',donor:random(),amount:'10',consent:random(),encrypted:'test',ledger:2,state:'held',due:new Date(30*day),expires:new Date(60*day),proof:random()}})
  try{
    const fetch=vi.fn()
    vi.stubGlobal('fetch',fetch)
    await Promise.all([refreshNotices(owner,23*day),refreshNotices(owner,23*day)])
    const result=await inbox(owner)
    expect(result.unread).toBe(2)
    const notice=result.rows.find(n=>n.message==='due7')!
    expect((await markRead('other',notice.id)).count).toBe(0)
    expect(await previewMail('other',notice.id,'en')).toBeNull()
    expect((await previewMail(owner,notice.id,'tr'))?.text).toContain('7 gün')
    expect((await previewMail(owner,notice.id,'ar'))?.html).toContain('rtl')
    await markRead(owner,notice.id)
    expect((await inbox(owner)).unread).toBe(1)
    expect(fetch).not.toHaveBeenCalled()
  }finally{
    vi.unstubAllGlobals()
    await db.escrowNotice.deleteMany({where:{escrowId:id}})
    await db.escrow.delete({where:{id}})
  }
})
it('one review per paid member, private text, global threshold independent of report filters',async()=>{
  if(!process.env.HAYRA_TEST_ADMIN_SECRET)throw Error('QA only')
  const ids=Array.from({length:5},()=>random())
  const campaign=random().slice(0,18).toLowerCase().replace(/[^a-z]/g,'a')
  const input={rating:4,ease:5,note:'private-'+random()}
  const report=()=>transparency(new URLSearchParams({campaign}))
  await db.member.createMany({data:ids.map(id=>({id,name:'QA',email:id+'@example.invalid'}))})
  try{
    expect(await saveReview(ids[0],input)).toBe(403)
    expect(await saveReview(ids[0],{...input,rating:6})).toBe(400)
    await db.donation.createMany({data:ids.slice(0,4).map(memberId=>({id:random(),memberId,campaign,hash:random(),recipient:random(),wallet:'same',stage:0,count:1,title:'QA',amount:'1',expires:new Date()}))})
    for(const id of ids.slice(0,4))expect(await saveReview(id,input)).toBe(200)
    await saveReview(ids[0],{...input,rating:5})
    expect((await myReview(ids[0])).review?.rating).toBe(5)
    expect((await report())?.reviews).toBeNull()
    await db.escrow.create({data:{owner:ids[4],id:random(),campaign,contract:random(),donor:'same',amount:'2',consent:random(),encrypted:'test',ledger:2,state:'completed',
      operations:{create:{hash:random(),action:'confirm_completion',actor:random(),status:'SUCCESS',expires:new Date()}}}})
    expect(await saveReview(ids[4],input)).toBe(200)
    const data=await report()
    expect(data?.reviews).toEqual({average:4.2,count:5})
    expect(data?.totals).toMatchObject({members:5,donors:1,count:5})
    expect(JSON.stringify(data)).not.toContain(input.note)
    expect((await reviewHistory()).filter(r=>r.note===input.note)).toHaveLength(5)
    expect((await db.productReview.findFirst({where:{memberId:ids[0]}}))?.note).not.toContain(input.note)
  }finally{
    await db.escrowOp.deleteMany({where:{escrow:{campaign}}})
    await db.escrow.deleteMany({where:{campaign}})
    await db.donation.deleteMany({where:{campaign}})
    await db.member.deleteMany({where:{id:{in:ids}}})
  }
})
