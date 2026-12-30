import {test,expect} from '@playwright/test'
const hash='a'.repeat(64)
for(const lang of ['tr','en','es','ar']){
 test('dashboard and receipt · '+lang,async({page})=>{
  const report={updated:new Date().toISOString(),
    totals:{total:'13',paid:'10',held:'3',refunded:'0',family:'0',count:3,donors:2},
    regions:[{country:'TR',amount:'10',count:2,campaign:'genel'},{country:'ES',amount:'3',count:1,campaign:'genel'}],
    series:[{day:'2026-12-30',amount:'13'}],recent:[{hash,date:new Date().toISOString(),amount:'10',campaign:'genel'}]}
  await page.route('**/api/transparency?*',r=>r.fulfill({json:report}))
  await page.route('**/api/certificates/**',r=>r.fulfill({json:{hash,amount:'10.0000000',date:report.updated,title:'Test'}}))
  await page.setViewportSize({width:360,height:820})
  await page.goto('/'+lang+'/transparency')
  await expect(page.locator('.impactMap svg path[role=button]')).toHaveCount(2)
  await page.locator('.impactList button').last().click()
  await expect(page.locator('.impactMap svg path[aria-pressed=true] title')).toContainText('3 XLM')
  await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const next=page.waitForRequest(r=>r.url().includes('period=month'))
  await page.locator('.impactHead button').last().click()
  await next
  await page.goto('/'+lang+'/verify/'+hash)
  await expect(page.locator('.receiptPage')).toContainText('10.0000000 XLM')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 })
}
test('public verification does not grant PDF access',async({request})=>{
 expect((await request.get('/api/certificates/'+hash+'/pdf')).status()).toBe(401)
 expect((await request.get('/api/certificates/invalid')).status()).toBe(404)
 expect((await request.get('/api/transparency?period=bad')).status()).toBe(400)
})
