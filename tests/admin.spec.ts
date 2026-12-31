import {test,expect} from '@playwright/test'
import {Keypair,Networks,Transaction} from '@stellar/stellar-sdk'

test('Yönetici Freighter imzasıyla üyelik olmadan tüm panele erişir ve çıkış yapar',async({page})=>{
 test.skip(!process.env.HAYRA_TEST_ADMIN_SECRET,'Yalnızca izole test cüzdanı')
 const key=Keypair.fromSecret(process.env.HAYRA_TEST_ADMIN_SECRET!)
 const address=key.publicKey()
 await page.exposeFunction('signTestAdmin',(xdr:string,network:string)=>{
  expect(network).toBe(Networks.TESTNET)
  const tx=new Transaction(xdr,network)
  tx.sign(key)
  return tx.toXDR()
 })
 await page.addInitScript((wallet)=>{
  window.addEventListener('message',async({data})=>{
   if(data?.source!=='FREIGHTER_EXTERNAL_MSG_REQUEST')return
   const response:Record<string,unknown>={source:'FREIGHTER_EXTERNAL_MSG_RESPONSE',messagedId:data.messageId,
    isConnected:true,isAllowed:true,publicKey:wallet,network:'TESTNET',networkPassphrase:'Test SDF Network ; September 2015'}
   if(data.type==='SUBMIT_TRANSACTION'){
    response.signedTransaction=await (window as any).signTestAdmin(data.transactionXdr,data.networkPassphrase)
    response.signerAddress=wallet
   }
   window.postMessage(response,location.origin)
  })
 },address)

 await page.goto('/tr/admin/login')
 await expect(page.getByRole('heading',{name:'Yönetici girişi'})).toBeVisible()
 await page.getByRole('button',{name:'Yönetici cüzdanıyla doğrula'}).click()
 await page.getByText('Freighter',{exact:true}).click()
 await expect(page).toHaveURL(/\/tr\/admin$/)
 await expect(page.getByRole('heading',{name:'Yönetim paneli'})).toBeVisible()
 await expect(page.getByText(address,{exact:true})).toBeVisible()
 const session=await page.context().cookies()
 expect(session.find(c=>c.name==='hayra-admin')).toMatchObject({httpOnly:true,secure:true,sameSite:'Strict'})
 expect(session.find(c=>c.name==='hayra')).toBeUndefined()

 for(const route of ['metrics','monitoring','feedback','events','security','project-status']){
  expect((await page.request.get('/api/admin/insights/'+route)).status()).toBe(200)
  await page.goto('/tr/admin/'+route)
  await expect(page.getByTestId('insights').locator('article').first()).toBeVisible()
  if(process.env.HAYRA_CAPTURE==="1" && ["metrics","monitoring"].includes(route))await page.getByTestId("insights").screenshot({path:"docs/images/"+route+".png"})
  if(route==='project-status'){
   const path='/api/admin/insights/project-status'
   const headers={Origin:process.env.APP_ORIGIN!}
   const link='https://example.invalid/check'
   expect((await page.request.post(path,{headers,data:{item:'commits8',link}})).status()).toBe(400)
   expect((await page.request.post(path,{headers,data:{item:'mobile',link}})).ok()).toBe(true)
   expect((await (await page.request.get(path)).json()).proofs.mobile).toBe(link)
   expect((await (await page.request.get('/api/admin/insights/security')).json()).proofs.mobile).toBeUndefined()
   expect((await page.request.post(path,{headers,data:{item:'mobile',link:''}})).ok()).toBe(true)
   for(const [lang,label] of Object.entries({tr:'Proje durumu',en:'Project status',es:'Estado del proyecto',ar:'حالة المشروع'})){
    await page.goto('/'+lang+'/admin/'+(lang==='tr'?'challenges':'project-status'))
    await expect(page).toHaveURL(new RegExp('/'+lang+'/admin/project-status$'))
    await expect(page.getByTestId('insights').locator('h3')).toHaveText(label)
    await expect(page.getByTestId('insights').locator('progress')).toHaveCount(1)
    await expect(page.getByTestId('insights')).not.toContainText(/Belt|\+ commits|Demo Day/)
   }
  }
  if(route==='security'){
   const path='/api/admin/insights/security'
   const headers={Origin:process.env.APP_ORIGIN!}
   expect((await page.request.post(path,{headers,data:{item:'roles',link:'javascript:void(0)'}})).status()).toBe(400)
   expect((await page.request.post(path,{headers,data:{item:'roles',link:'https://example.invalid/test'}})).ok()).toBe(true)
   expect((await (await page.request.get(path)).json()).proofs.roles).toBe('https://example.invalid/test')
   expect((await page.request.post(path,{headers,data:{item:'roles',link:''}})).ok()).toBe(true)
  }
  if(route==='feedback'){
   const {default:write}=await import('write-excel-file/node')
   const {columns}=await import('../lib/insights')
   const buffer=await write([columns,['QA','test@example.org',Keypair.random().publicKey(),'4','5','QA sample','Improve','No']].map(row=>row.map(value=>({value})))).toBuffer()
   await page.locator('input[type=file]').setInputFiles({name:'test.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer})
   await expect(page.getByText('QA sample').first()).toBeVisible()
   const download=page.waitForEvent('download')
   await page.getByText('Excel indir',{exact:false}).click()
   expect((await download).suggestedFilename()).toBe('hayra-private.xlsx')
  }
 }
 for(const lang of ['tr','en','es','ar']){
  await page.setViewportSize({width:360,height:800})
  await page.goto('/'+lang+'/admin/metrics')
  await expect(page.getByTestId('insights').locator('article').first()).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 }
 await page.setViewportSize({width:1280,height:820})
 for(const route of ['members','donations','requests','campaigns','mail']){
  await page.goto('/tr/admin/'+route)
  await expect(page.getByRole('heading',{name:'Yönetim paneli'})).toBeVisible()
 }
 await expect(page.getByRole('heading',{name:'Gönderici ayarları'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Doğrula ve kaydet'})).toBeEnabled()
 await page.locator('.mailPanel summary').click()
 await expect(page.getByLabel('Redirect URI')).toHaveValue((process.env.APP_ORIGIN||'http://localhost:3000')+'/api/admin/mail/google/callback')
 await page.getByLabel('Client ID').fill('1234-test.apps.googleusercontent.com')
 await page.getByLabel('Client Secret').fill('test-credential-only')
 await page.route('https://accounts.google.com/**',async route=>{
  const u=new URL(route.request().url())
  const callback=new URL(u.searchParams.get('redirect_uri')!)
  callback.searchParams.set('state',u.searchParams.get('state')!)
  callback.searchParams.set('error','access_denied')
  await route.fulfill({status:302,headers:{Location:callback.href}})
 })
 await page.getByRole('button',{name:'Gmail hesabını bağla'}).click()
 await expect(page.getByText(/Gmail işlemi tamamlanamadı/)).toBeVisible()
 await page.reload()
 await expect(page.getByRole('button',{name:'Doğrula ve kaydet'})).toBeEnabled()
 await expect(page.getByRole('button',{name:'Test e-postası gönder'})).toBeDisabled()
 // Invalid dummy fields fail before any real SMTP connection is attempted.
 await page.getByRole('button',{name:'Doğrula ve kaydet'}).click()
 const mailAlert=page.locator('.mailPanel').getByRole('alert')
 await expect(mailAlert).toContainText('Gönderici olarak tam Gmail adresinizi girin.')
 await page.getByLabel('Gmail adresi').fill('sender@gmail.com')
 await page.getByLabel('Google uygulama şifresi').fill('short')
 await page.getByRole('button',{name:'Bağlantıyı kontrol et'}).click()
 await expect(mailAlert).toContainText('16 karakterli uygulama şifresini girin.')
 await page.locator('.language').selectOption('en')
 await page.getByRole('button',{name:'Verify and save'}).click()
 await expect(mailAlert).toContainText('Enter your 16-character Google app password.')
 await page.locator('.language').selectOption('tr')
 expect((await page.request.get('/api/donations/mine')).status()).toBe(401)
 await page.getByRole('button',{name:'Yönetici çıkışı'}).click()
 await expect(page).toHaveURL(/\/tr\/admin\/login$/)
 expect((await page.request.get('/api/admin/overview')).status()).toBe(401)
 await page.goto('/tr/admin/mail')
 await expect(page).toHaveURL(/\/tr\/admin\/login\?uyari=yetki$/)
})

test('Yönetici girişi dört dilde açık, korumalı alt sayfalar kapalıdır',async({page})=>{
 for(const [lang,title] of [['tr','Yönetici girişi'],['en','Admin sign-in'],['es','Acceso de administrador'],['ar','دخول المسؤول']]){
  await page.goto('/'+lang+'/admin/mail')
  await expect(page).toHaveURL(new RegExp('/'+lang+'/admin/login\\?uyari=yetki$'))
  await expect(page.getByRole('heading',{name:title})).toBeVisible()
 }
})
