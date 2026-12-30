import {test,expect} from '@playwright/test'
import {Transaction,Keypair,Networks} from '@stellar/stellar-sdk'
test('Geniş ekran yardım görselleri ana içeriğe taşmaz',async({page,request})=>{
 const images=['paylasim','umut','bugday','su-kuyusu','dayanisma','iyilik','gun-dogumu','huzur']
 for(const name of images){
  const path='/'+name+'.webp'
  const response=await request.get(path)
  expect(response.ok()).toBe(true)
  expect(response.headers()['content-type']).toContain('image/webp')
 }
 for(const lang of ['tr','en','es','ar']){
  await page.goto('/'+lang)
  const art=page.locator('.landingSideArt')
  await expect(art).toHaveCount(4)
  for(const width of [360,1280,1599,1600,1920,2560]){
   await page.setViewportSize({width,height:1000})
   if(width<1600){
    for(const group of await art.all())await expect(group).toBeHidden()
   }else{
    for(const group of await art.all())await expect(group).toBeVisible()
    const fits=await page.locator('.landingArtSection').evaluateAll(sections=>sections.every(section=>{
     const content=section.querySelector(':scope > .wrap')!.getBoundingClientRect()
     const bounds=section.getBoundingClientRect()
     const left=section.querySelector('.landingSideArtLeft')!.getBoundingClientRect()
     const right=section.querySelector('.landingSideArtRight')!.getBoundingClientRect()
     return [left,right].every(rect=>rect.width>0&&rect.height>0&&rect.top>=bounds.top&&rect.bottom<=bounds.bottom)&&
      left.left>=0&&left.right<content.left&&right.left>content.right&&right.right<=innerWidth
    }))
    expect(fits,lang+' '+width).toBe(true)
    const fillsCampaign=await page.locator('.campaignArtSection').evaluate(section=>{
     const height=section.getBoundingClientRect().height
     return Array.from(section.querySelectorAll('.landingSideArt picture')).every(picture=>Math.abs(picture.getBoundingClientRect().height-(height-48))<2)
    })
    expect(fillsCampaign,lang+' '+width).toBe(true)
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
  for(const [index,img] of (await art.locator('img').all()).entries()){
   await img.scrollIntoViewIfNeeded()
   await expect.poll(()=>img.evaluate((image:HTMLImageElement,name)=>image.complete&&image.naturalWidth>1&&image.currentSrc.endsWith('/'+name+'.webp'),images[index])).toBe(true)
  }
  await page.locator('header .theme select').selectOption('dark')
  for(const group of await art.all())await expect(group).toHaveCSS('filter','brightness(0.7)')
  await page.locator('header .theme select').selectOption('light')
 }
})
test('Misafir menüsünde ve giriş formunda yönetici bağlantısı yok',async({page})=>{
 for(const lang of ['tr','en','es','ar']){
  await page.goto('/'+lang+'/login')
  await expect(page.locator('input[type=password]').first()).toBeVisible()
  await expect(page.locator('a[href*="/admin"]')).toHaveCount(0)
  await page.setViewportSize({width:360,height:820})
  await page.locator('header .mobile').click()
  await expect(page.locator('header .drop')).toBeVisible()
  await expect(page.locator('a[href*="/admin"]')).toHaveCount(0)
  await page.setViewportSize({width:1280,height:820})
 }
})
test('Girişte şifre görünürlüğü',async({page})=>{
 await page.goto('/giris')
 const input=page.getByLabel('Şifre',{exact:true})
 await expect(input).toHaveAttribute('type','password')
 await input.fill('deneme-parolasi')
 await page.getByRole('button',{name:'Şifreyi göster'}).click()
 await expect(input).toHaveAttribute('type','text')
 await page.getByRole('button',{name:'Şifreyi gizle'}).click()
 await expect(input).toHaveAttribute('type','password')
 await expect(input).toHaveValue('deneme-parolasi')
})
for(const width of [360,1280])test('Bağış formu '+width,async({page})=>{
 await page.setViewportSize({width,height:840})
 await page.goto('/tr')
 await page.getByLabel('Tema').selectOption('dark')
 await page.getByRole('button',{name:/Adak kurbanı/}).click()
 await expect(page).toHaveURL(/tr\/login/)
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
 await expect(page.getByRole('button',{name:'Giriş yap'})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('imza, tekrar kullanımı ve yetki',async({request})=>{
 const post=(action:string,params={})=>request.post('/api',{headers:{Origin:process.env.APP_ORIGIN||'http://localhost:3000'},data:{action,...params}})
 expect((await post('mine')).status()).toBe(401)
 const key=Keypair.random()
 const {xdr}=await (await post('challenge',{address:key.publicKey()})).json()
 const tx=new Transaction(xdr,Networks.TESTNET)
 tx.sign(key)
 const payload={xdr:tx.toXDR()}
 expect((await post('login',payload)).ok()).toBeTruthy()
 expect((await post('login',payload)).status()).toBe(401)
 expect((await post('admin')).status()).toBe(401)
 expect((await post('prepare')).status()).toBe(401)
})
test('Testnet üzerinde gerçek test transferi',async({request})=>{
 test.skip(process.env.LIVE_TESTNET!=='1','LIVE_TESTNET=1 ile çalışır')
 test.setTimeout(120000)
 const key=Keypair.random()
 const address=key.publicKey()
 const funded=await request.get('https://friendbot.stellar.org/?addr='+address)
 expect(funded.ok()).toBeTruthy()
 async function post(action:string,params={}){
 const response=await request.post('/api',{headers:{Origin:process.env.APP_ORIGIN||'http://localhost:3000'},data:{action,...params}})
 expect(response.ok(),await response.text()).toBeTruthy()
 return response.json()
 }
 function sign(xdr:string){const tx=new Transaction(xdr,Networks.TESTNET);tx.sign(key);return tx.toXDR()}
 await post('login',{xdr:sign((await post('challenge',{address})).xdr)})
 expect((await post('home',{})).devMail).toBe(true)
 await enrollWallet(post)
 const payment=await post('prepare',{id:'genel',amount:'1',expected:'1.0000000'})
 const result=await post('submit',{id:payment.id,xdr:sign(payment.xdr)})
 expect((await post('check',{id:payment.id})).hash).toBe(result.hash)
 expect((await post('mine'))[0].stage).toBe(0)
})
import fs from 'node:fs'
async function enrollWallet(post:(a:string,b:object)=>Promise<any>){
 const email='live-'+Date.now()+'@example.invalid'
 await post('signup',{enroll:true,email,first:'Test',last:'Üye'})
 const file=fs.readdirSync('.local-mail').find(f=>fs.readFileSync('.local-mail/'+f,'utf8').startsWith(email+'\n'))
 if(!file)throw Error('Yerel posta gerekli')
 const code=fs.readFileSync('.local-mail/'+file,'utf8').split('Doğrulama kodunuz: ')[1].slice(0,6)
 await post('verify',{purpose:'verify',code})
}
import {PrismaClient} from '@prisma/client'
import 'dotenv/config'
test('Kayıt, e-posta doğrulama, tema ve bağış formu',async({page})=>{
 test.skip(process.env.LOCAL_MAIL!=='1'||!!process.env.SMTP_URL,'Yerel posta gerekli')
 test.setTimeout(120000)
 const current=await page.request.post('/api',{headers:{Origin:process.env.APP_ORIGIN||'http://localhost:3000'},data:{action:'home'}})
 test.skip(!(await current.json()).devMail,'Yerel posta devre dışı')
 const db=new PrismaClient()
 const email='browser-'+Date.now()+'@example.invalid'
 try{
 await page.setViewportSize({width:360,height:800})
 await page.goto('/kayit')
 await expect(page).toHaveURL((process.env.APP_ORIGIN||'http://localhost:3000')+'/tr/register')
 await page.getByLabel('Ad',{exact:true}).fill('Deneme')
 await page.getByLabel('Soyad').fill('Test')
 await page.getByLabel('E-posta').fill(email)
 await page.getByLabel('Şifre',{exact:true}).fill('local-only-test-password')
 const password=page.getByLabel('Şifre',{exact:true})
 await expect(password).toHaveAttribute('type','password')
 await page.getByRole('button',{name:'Şifreyi göster'}).click()
 await expect(password).toHaveAttribute('type','text')
 await page.getByRole('button',{name:'Şifreyi gizle'}).click()
 await expect(password).toHaveAttribute('type','password')
 await expect(password).toHaveValue('local-only-test-password')
 await page.getByRole('button',{name:'Doğrulama kodu gönder'}).click()
 await expect(page.getByRole('status')).toContainText('local-mail')
 const file=fs.readdirSync('.local-mail').find(f=>fs.readFileSync('.local-mail/'+f,'utf8').startsWith(email+'\n'))!
 const path='.local-mail/'+file
 const code=fs.readFileSync(path,'utf8').split('Doğrulama kodunuz: ')[1].slice(0,6)
 fs.unlinkSync(path)
 await expect(page.getByRole('button',{name:/Tekrar gönder/})).toBeDisabled()
 await page.getByLabel('Doğrulama kodu',{exact:true}).fill(code)
 await page.getByRole('button',{name:'Üyeliği doğrula'}).click()
 await expect(page.getByRole('heading',{name:'Deneme Test'})).toBeVisible()
 await page.getByLabel('Tema').selectOption('dark')
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
 await page.goto('/admin')
 await expect(page.getByRole('alert').filter({hasText:'Yetkiniz yoktur.'})).toBeVisible()
 await expect(page).toHaveURL(/tr\/admin\/login\?uyari=yetki/)
 await page.goto('/tr')
 await page.getByRole('button',{name:/Adak kurbanı/}).click()
 await page.getByRole('button',{name:/Cüzdan bağla ve devam/}).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('vekâlet')
 await page.keyboard.press('Escape')
 await page.getByRole('button',{name:/Genel bağış/}).click()
 await page.getByLabel(/Bağış tutarı/).fill('-1')
 await page.getByRole('button',{name:/Cüzdan bağla ve devam/}).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('XLM')
 await page.keyboard.press('Escape')
 await page.getByRole('button',{name:'Menü'}).click()
 await page.getByRole('button',{name:'Çıkış'}).click()
 await expect(page).toHaveURL(/\/tr$/)
 await expect(page.getByRole('link',{name:'Giriş yap'})).toBeVisible()
 await page.goto('/sifremi-unuttum')
 await page.getByLabel('E-posta').fill(email)
 await page.getByRole('button',{name:'Doğrulama kodu gönder'}).click()
 await expect(page.getByRole('status')).toContainText('local-mail')
 const file2=fs.readdirSync('.local-mail').find(f=>fs.readFileSync('.local-mail/'+f,'utf8').startsWith(email+'\n'))!
 const newCode=fs.readFileSync('.local-mail/'+file2,'utf8').split('Doğrulama kodunuz: ')[1].slice(0,6)
 fs.unlinkSync('.local-mail/'+file2)
 await page.getByLabel('Doğrulama kodu',{exact:true}).fill(newCode)
 await page.getByRole('button',{name:'Kodu doğrula'}).click()
 await page.getByLabel('Yeni şifreniz').fill('password-test-2')
 await page.getByRole('button',{name:'Şifreyi kaydet'}).click()
 await expect(page.getByRole('heading',{name:'Şifreniz güncellendi'})).toBeVisible()
 }finally{
 const m=await db.member.findUnique({where:{email}})
 if(m){await db.token.deleteMany({where:{memberId:m.id}});await db.member.delete({where:{id:m.id}})}
 await db.$disconnect()
 }
})
test('Misafir yönetim panelinden yönetici girişine yönlendirilir',async({page})=>{
 await page.goto('/admin')
 await expect(page.getByRole('alert').filter({hasText:'Yetkiniz yoktur.'})).toBeVisible()
 await expect(page).toHaveURL(/tr\/admin\/login\?uyari=yetki/)
 await expect(page.getByRole('heading',{name:'Yönetim paneli'})).toHaveCount(0)
})
for(const [admin,canAdmin] of [[false,false],[false,true],[true,true]])test('Üye menüsünde bağlı cüzdan adresi ve dört dil, admin='+admin+' canAdmin='+canAdmin,async({page})=>{
 const wallet=Keypair.random().publicKey()
 await page.route('**/api/campaigns',route=>route.fulfill({json:{wallet,profile:{addresses:[wallet],canAdmin},admin,campaigns:[],recent:[],total:'0',size:0}}))
 await page.route('**/api/account/locale',route=>route.fulfill({json:{ok:true}}))
 await page.goto('/tr')
 const header=page.locator('header')
 await expect(header.locator('.memberBar')).toBeVisible()
 const doc=await page.evaluateHandle(()=>document)
 for(const lang of ['tr','en','es','ar']){
  if(lang!=='tr')await header.locator('.language').selectOption(lang)
  await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr')
  await expect(header.locator('.tools a')).toHaveAttribute('href','/'+lang+'/account')
  expect(await page.evaluate(previous=>previous===document,doc)).toBe(true)
  for(const width of [360,768,951,1024,1280,1440]){
   await page.setViewportSize({width,height:820})
   const mobile=width<=950
   if(mobile)await header.locator('.mobile').click()
   const menu=header.locator(mobile?'.drop':'nav')
   const address=menu.locator('.walletAddress')
   await expect(address).toBeVisible()
   await expect(address).toHaveText(wallet.slice(0,6)+'…'+wallet.slice(-5))
   await expect(address).toHaveCSS('direction','ltr')
   await expect(menu.locator('a[href$="/admin/login"]')).toHaveCount(canAdmin&&!admin?1:0)
   await expect(menu.locator('a[href="/'+lang+'/admin"]')).toHaveCount(admin?1:0)
   await page.evaluate(()=>document.fonts.ready.then(()=>true))
   const fits=await header.evaluate((el,mobile)=>{
    const rect=(selector:string)=>el.querySelector(selector)!.getBoundingClientRect()
    const bar=rect('.bar'), tools=rect('.tools'), brand=rect('.brand')
    const items=Array.from(el.querySelectorAll(mobile?'.drop > *':'nav > *'),item=>item.getBoundingClientRect())
    const center=(r:DOMRect)=>r.top+r.height/2
    return document.documentElement.scrollWidth<=innerWidth &&
     tools.left>=0 && tools.right<=innerWidth &&
     items.every(r=>r.left>=0 && r.right<=innerWidth) &&
     (mobile || (Math.abs(center(brand)-center(tools))<1 &&
      items.every(r=>r.top>tools.bottom && r.bottom<=bar.bottom-8 && Math.abs(center(r)-center(items[0]))<1)))
   },mobile)
   expect(fits,lang+' '+width).toBe(true)
   if(mobile)await header.locator('.mobile').click()
  }
 }
})

test('Helal bağış aile formu ve ön onay',async({page})=>{
 const wallet=Keypair.random().publicKey()
 const campaign={id:'genel',active:true,title:'Test',description:'',price:null,proxy:false,shares:false}
 await page.route('**/api/campaigns',r=>r.fulfill({json:{wallet,profile:{addresses:[wallet]},campaigns:[campaign],recent:[],total:'0',size:0}}))
 let saved=false
 await page.route('**/api/escrow',r=>{
  const b=r.request().postDataJSON()
  if(b.command==='save')saved=b.accept&&b.expected==='10.0000000'&&b.family.length===2
  return r.fulfill({json:{configured:false,rows:[]}})
 })
 await page.goto('/tr/halal')
 const button=page.getByRole('button',{name:'Planı kaydet'})
 await expect(button).toBeDisabled()
 await page.locator('fieldset select').selectOption('son')
 await page.getByRole('button',{name:'+ Aile bireyi'}).click()
 for(const field of await page.locator('fieldset').all()){
  await field.getByLabel('Ad soyad').fill('Test')
  await field.locator('input[dir=ltr]').fill(Keypair.random().publicKey())
 }
 await expect(page.getByText(/6.6666667 XLM/)).toBeVisible()
 await page.locator('input[name=accept]').check()
 await button.click()
 await expect.poll(()=>saved).toBe(true)
 for(const lang of ['tr','en','es','ar']){
  await page.setViewportSize({width:360,height:850})
  await page.goto('/'+lang+'/halal')
  await expect(page.locator('fieldset')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 }
})

test('Emanet ekranı açıkken ödeme, iade ve aile dağıtımı sınırları değişir',async({page})=>{
 const wallet=Keypair.random().publicKey()
 const now=Date.UTC(2026,11,30)
 await page.clock.install({time:now})
 await page.clock.pauseAt(now+1000)
 const row={
  id:'mock',state:'held',dual:true,owner:true,donor:wallet,amount:'1.0000000',
  terms:'Kayıt anındaki koşullar',title:'Test',consent:'mock',proof:'mock',
  family:[],history:[],notices:[],documents:[{action:'evidence',hash:'mock'}],
  due:new Date(now+5000).toISOString(),expires:new Date(now+5000+30*86400000).toISOString()
 }
 await page.route('**/api/campaigns',r=>r.fulfill({json:{wallet,profile:{addresses:[wallet]},campaigns:[],recent:[],total:'0',size:0}}))
 await page.route('**/api/escrow',r=>r.fulfill({json:{configured:true,rows:[row]}}))
 await page.goto('/tr/halal')
 await page.getByText('Kabul edilen koşullar').click()
 await expect(page.getByText(row.terms)).toBeVisible()
 const refund=page.getByRole('button',{name:'İade al',exact:true})
 await expect(page.getByText(/1\/2/)).toBeVisible()
 await expect(refund).toHaveCount(0)
 await page.clock.fastForward(4000)
 await expect(refund).toBeEnabled()
 await expect(page.getByText(/1\/2/)).toHaveCount(0)
 await page.clock.fastForward(15*86400000)
 await page.clock.fastForward(15*86400000)
 await expect(refund).toHaveCount(0)
 await expect(page.getByText(/İade süresi doldu/)).toBeVisible()
})
