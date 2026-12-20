import {test,expect} from '@playwright/test'
import {Keypair} from '@stellar/stellar-sdk'

test('Freighter adresi yalnızca izinle görünür ve hesap değişimini izler',async({page})=>{
 const keys=[Keypair.random().publicKey(),Keypair.random().publicKey()]
 await page.setViewportSize({width:360,height:800})
 await page.addInitScript((addresses)=>{
  window.addEventListener('message',({data})=>{
   if(data?.source!=='FREIGHTER_EXTERNAL_MSG_REQUEST')return
   if(data.type==='REQUEST_ACCESS')localStorage.permission='yes'
   const isAllowed=localStorage.permission==='yes'
   window.postMessage({source:'FREIGHTER_EXTERNAL_MSG_RESPONSE',messagedId:data.messageId,
    isConnected:true,isAllowed,publicKey:isAllowed?addresses[Number(localStorage.index||0)]:''},location.origin)
  })
 },keys)
 await page.goto('/kayit')
 const allow=page.getByRole('button',{name:'Freighter adresimi göster'})
 await expect(allow).toBeVisible()
 await expect(page.locator('.previewWallet code')).toHaveCount(0)
 await allow.click()
 await expect(page.locator('.previewWallet code')).toHaveText(keys[0])
 await page.goto('/giris')
 await expect(page.locator('.previewWallet code')).toHaveText(keys[0])
 await page.evaluate(()=>{localStorage.index='1';window.dispatchEvent(new Event('focus'))})
 await expect(page.locator('.previewWallet code')).toHaveText(keys[1])
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.evaluate(()=>{localStorage.permission='no';window.dispatchEvent(new Event('focus'))})
 await expect(allow).toBeVisible()
})
