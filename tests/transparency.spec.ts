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

test('route preview, zoom, flags and reduced motion',async({page,request})=>{
  expect((await request.get('/api/flags/TR')).headers()['content-type']).toContain('image/svg+xml')
  expect((await request.get('/api/flags/ZZ')).status()).toBe(404)
  await page.setViewportSize({width:360,height:800})
  await page.goto('/tr/transparency')
  const preview=page.getByRole('button',{name:'Örnek rotayı göster'})
  await preview.click()
  await expect(page.locator('.mapRoute')).toContainText('Somali')
  await expect(page.locator('.mapRoute img')).toHaveCount(2)
  await expect(page.locator('.traveller')).toBeVisible()
  await page.getByRole('button',{name:'Hareketi durdur'}).click()
  await expect(page.locator('.traveller')).toBeHidden()
  await page.getByRole('button',{name:'Hareketi başlat'}).click()
  const zoom=page.getByRole('button',{name:'Yakınlaştır'})
  await expect(zoom.locator('path').first()).toHaveCSS('stroke',await zoom.evaluate(el=>getComputedStyle(el).color))
  await zoom.click()
  await expect(page.locator('.atlasTools bdi')).toHaveText('2×')
  await zoom.click()
  await zoom.click()
  await expect(zoom).toBeDisabled()
  await expect(page.locator('.atlasTools bdi')).toHaveText('8×')
  const canvas=page.locator('.atlasCanvas')
  const before=await canvas.getAttribute('viewBox')
  await canvas.hover()
  const bounds=(await canvas.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(bounds.x+30,bounds.y+30,{steps:4})
  await page.mouse.up()
  await expect(canvas).not.toHaveAttribute('viewBox',before!)
  await page.getByRole('button',{name:'Dünya görünümüne dön'}).click()
  await expect(page.locator('.atlasCanvas')).toHaveAttribute('viewBox','0 0 900 454')
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect(page.locator('.traveller')).toBeHidden()
  await expect(page.locator('.flight')).toBeVisible()
  await page.getByRole('button',{name:'Bağış haritasına dön'}).click()
  await expect(page.locator('.mapExample')).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('new donation animation uses changes within the same filter only',async({page})=>{
  await page.clock.install()
  let count=1
  await page.route('**/api/transparency?*',r=>r.fulfill({json:{
    updated:new Date().toISOString(),totals:{total:'1',paid:'1',held:'0',refunded:'0',family:'0',donors:1,count},
    regions:[{country:'SO',dispatchCountry:'TR',campaign:'genel',amount:'1',count}],
    series:[],recent:[]
  }}))
  await page.goto('/tr/transparency')
  await expect(page.locator('.flight')).toHaveCount(1)
  await expect(page.locator('.mapNews')).toHaveCount(0)
  count++
  await page.clock.fastForward(31000)
  await expect(page.locator('.mapNews')).toContainText('Yeni bağış')
  await expect(page.locator('.newBeacon')).toHaveCount(1)
  await page.clock.fastForward(8000)
  await expect(page.locator('.mapNews')).toHaveCount(0)
  count++
  await page.getByRole('button',{name:'Haftalık'}).click()
  await expect(page.locator('.impactList button')).toContainText('(3)')
  await expect(page.locator('.mapNews')).toHaveCount(0)
})
