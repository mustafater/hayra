import {test,expect} from '@playwright/test'
for(const lang of ['tr','en','es','ar']){
 test('wallet-free simulator · '+lang,async({page})=>{
  await page.setViewportSize({width:360,height:800})
  const transfers:string[]=[]
  page.on('request',r=>{if(/escrow|donations|stellar\.org/.test(r.url())&&r.method()==='POST')transfers.push(r.url())})
  await page.goto('/'+lang+'/simulator')
  await expect(page.locator('.simTabs button')).toHaveCount(4)
  await expect(page.locator('.simBar i')).toHaveCount(2)
  for(let i=0;i<4;i++){
    await page.locator('.simTabs button').nth(i).click()
    await page.locator('.sim li button').last().click()
    await expect(page.locator('.simResult div')).toHaveCount(i<2?0:2)
  }
  await page.locator('.simFamily select').first().selectOption('daughter')
  await expect(page.locator('.sim [role=alert]')).toBeVisible()
  await expect(page.locator('.simNext')).toBeDisabled()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  expect(transfers).toEqual([])
 })
}
test('private endpoints exclude guests and reject untrusted origins',async({request})=>{
 expect((await request.get('/api/reviews')).status()).toBe(401)
 for(const path of ['/api/reviews','/api/notifications']){
  expect((await request.post(path,{headers:{Origin:process.env.APP_ORIGIN!},data:{}})).status()).toBe(401)
  expect((await request.post(path,{headers:{Origin:'https://example.invalid'},data:{}})).status()).toBe(403)
 }
})

test('member reads a reminder, previews local mail and updates a private review',async({page,context,baseURL})=>{
 test.skip(!process.env.HAYRA_TEST_ADMIN_SECRET||process.env.LOCAL_MAIL!=='1'||!baseURL?.startsWith('http://localhost:'),'isolated QA only')
 const {PrismaClient}=await import('@prisma/client')
 const {randomUUID,createHash}=await import('node:crypto')
 const db=new PrismaClient()
 const owner=randomUUID(),id=randomUUID(),secret=randomUUID()
 const token=createHash('sha256').update(secret).digest('hex')
 await db.member.create({data:{id:owner,name:'Demo',email:owner+'@example.invalid'}})
 try{
  await db.token.create({data:{id:token,memberId:owner,wallet:'',kind:'member',expires:new Date(Date.now()+600000)}})
  await db.donation.create({data:{id:randomUUID(),memberId:owner,campaign:'qa',hash:randomUUID(),recipient:randomUUID(),wallet:'qa',stage:0,count:1,title:'QA',amount:'1',expires:new Date()}})
  await db.escrow.create({data:{owner,id,contract:randomUUID(),campaign:'qa',donor:randomUUID(),amount:'10',consent:randomUUID(),encrypted:'test',ledger:2,state:'held',due:new Date(Date.now()+7*86400000)}})
  await context.addCookies([{url:baseURL!,name:'hayra',value:secret}])
  await page.setViewportSize({width:390,height:844})
  await page.goto('/tr/account')
  const bell=page.locator('.inboxBell')
  await expect(bell.locator('b')).toHaveText('1')
  await bell.click()
  await expect(page.locator('.noticeRow')).toContainText('7 gün')
  await page.locator('.noticeRow button').last().click()
  await expect(page.frameLocator('.noticeBox iframe').locator('body')).toContainText('7 gün')
  await page.keyboard.press('Escape')
  await bell.click()
  await page.locator('.noticeRow button').first().click()
  await expect(bell.locator('b')).toHaveCount(0)
  await page.keyboard.press('Escape')
  const review=page.locator('.productReview')
  for(const field of await review.locator('fieldset').all())await field.locator('button').last().click()
  await review.locator('textarea').fill('Demo')
  await review.getByText('Kaydet',{exact:true}).click()
  await expect(review.locator('[role=status]')).toContainText('kaydedildi')
  await page.reload()
  await expect(review.locator('textarea')).toHaveValue('Demo')
 }finally{
  await db.escrowNotice.deleteMany({where:{escrowId:id}})
  await db.escrow.deleteMany({where:{id}})
  await db.donation.deleteMany({where:{memberId:owner}})
  await db.token.deleteMany({where:{id:token}})
  await db.member.delete({where:{id:owner}})
  await db.$disconnect()
 }
})
