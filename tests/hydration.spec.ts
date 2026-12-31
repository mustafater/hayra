import {test,expect} from '@playwright/test'

test('Leather betiği varken tema ve hydration',async({page})=>{
 const errors:string[]=[]
 page.on('console',msg=>{if(/hydration|hydrated|did not match/i.test(msg.text()))errors.push(msg.text())})
 page.on('pageerror',error=>errors.push(error.message))
 await page.addInitScript(()=>{
  localStorage.setItem('guestTheme','dark')
  const observer=new MutationObserver(()=>{
   if(!document.body)return
   observer.disconnect()
   const script=document.createElement('script')
   script.id='leather-provider'
   script.src='chrome-extension://ldinpeekobnhjjdofggfgjlcehhmanlj/inpage.js'
   document.body.prepend(script)
  })
  observer.observe(document,{subtree:true,childList:true})
 })
 await page.goto('/')
 await expect(page.locator('#leather-provider')).toHaveCount(1)
 await expect(page.getByLabel('Tema')).toBeEnabled()
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
 await page.getByLabel('Tema').selectOption('light')
 await expect(page.locator('html')).toHaveAttribute('data-theme','light')
 expect(errors).toEqual([])
})

test('tema tercihi kampanya servisi kapalıyken cihazda korunur',async({page})=>{
 await page.route('**/api/campaigns',route=>route.fulfill({status:503,json:{error:'Unavailable'}}))
 const theme=page.locator('header .theme select')
 const html=page.locator('html')
 for(const path of ['/tr','/tr/simulator']){
  const loaded=page.waitForResponse(r=>r.url().endsWith('/api/campaigns')&&r.status()===503)
  await page.goto(path)
  await loaded
  await expect(theme).toBeEnabled()
  if(path==='/tr'){
   await theme.selectOption('dark')
   await expect(html).toHaveAttribute('data-theme','dark')
  }else{
   await expect(theme).toHaveValue('dark')
   await theme.selectOption('light')
   await expect(html).toHaveAttribute('data-theme','light')
   await theme.selectOption('system')
   await expect(html).toHaveAttribute('data-theme','system')
  }
 }
})
