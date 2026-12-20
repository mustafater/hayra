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