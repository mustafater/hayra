import {test,expect} from '@playwright/test'
for(const [lang,title] of [['tr','Genel bağış'],['en','General donation'],['es','Donación general'],['ar','تبرع عام']]){
 test(lang+' layout and campaigns',async({page})=>{
  for(const width of [360,1280]){
   await page.setViewportSize({width,height:820})
   await page.goto('/'+lang)
   await expect(page.locator('html')).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr')
   await expect(page.getByRole('button',{name:new RegExp(title)})).toBeVisible()
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
 })
}
test('link language is temporary',async({page})=>{
 await page.goto('/tr/login')
 await page.locator('.language').selectOption('es')
 await expect(page).toHaveURL(/es\/login/)
 await page.goto('/ar/register')
 await expect(page.locator('h2')).toContainText('إنشاء حساب')
 await page.goto('/dogrula?islem=reset')
 await expect(page).toHaveURL(/es\/verify\?islem=reset/)
 await page.goto('/en/admin/members')
 await expect(page.getByRole('alert').filter({hasText:'Access denied'})).toBeVisible()
})

test('Dil geçişi sayfayı yenilemeden formu ve adresi korur',async({page})=>{
 await page.goto('/tr/login?from=donate#form')
 const email=page.locator('input[name=email]')
 const password=page.locator('input[name=password]')
 await email.fill('draft@example.invalid')
 await password.fill('draft-password')
 const documentStart=await page.evaluate(()=>performance.timeOrigin)
 await page.locator('.language').selectOption('ar')
 await expect(page).toHaveURL(/\/ar\/login\?from=donate#form$/)
 await expect(page.locator('html')).toHaveAttribute('lang','ar')
 await expect(page.locator('html')).toHaveAttribute('dir','rtl')
 await expect(email).toHaveValue('draft@example.invalid')
 await expect(password).toHaveValue('draft-password')
 expect(await page.evaluate(()=>performance.timeOrigin)).toBe(documentStart)
 await page.goBack()
 await expect(page.locator('html')).toHaveAttribute('lang','tr')
 await expect(email).toHaveValue('draft@example.invalid')
 expect(await page.evaluate(()=>performance.timeOrigin)).toBe(documentStart)
})

test('Kampanya başlıkları aynı sayfada anında çevrilir',async({page})=>{
 await page.goto('/tr')
 await expect(page.getByRole('button',{name:/Genel bağış/})).toBeVisible()
 const documentStart=await page.evaluate(()=>performance.timeOrigin)
 await page.locator('.language').selectOption('en')
 await expect(page.getByRole('button',{name:/General donation/})).toBeVisible()
 await page.locator('.language').selectOption('es')
 await expect(page.getByRole('button',{name:/Donación general/})).toBeVisible()
 expect(await page.evaluate(()=>performance.timeOrigin)).toBe(documentStart)
})

test('Arapça bağış bağlantısı ve dil değişimi kampanyayı korur',async({page})=>{
 await page.goto('/ar/donate?campaign=adak')
 await expect(page).toHaveURL(/ar\/login$/)
 await page.locator('.language').selectOption('en')
 await expect(page).toHaveURL(/en\/login$/)
 expect(await page.evaluate(()=>sessionStorage.donate)).toBe('adak')
})

test('Eksik kampanya alanları Türkçeye döner',async({page})=>{
 await page.route('**/api/campaigns',route=>route.fulfill({json:{
  campaigns:[{id:'test',active:true,title:'Türkçe başlık',description:'Türkçe açıklama',
   translations:[{locale:'es',title:'Título de prueba',description:''}]}],
  recent:[],size:0,total:'0'
 }}))
 await page.goto('/es')
 await expect(page.getByText('Título de prueba')).toBeVisible()
 await expect(page.getByText('Türkçe açıklama')).toBeVisible()
})

for (const lang of ['tr', 'en', 'es', 'ar']) {
  test(lang + ' public policy links and mobile layout', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 820 })
    await page.goto('/' + lang)
    for (const kind of ['privacy', 'terms', 'help']) {
      const path = '/' + lang + '/' + kind
      const link = page.locator('footer a[href="' + path + '"]')
      const title = await link.innerText()
      await link.click()
      await expect(page.locator('main h1')).toHaveText(title)
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (kind === 'privacy') await expect(page.locator('main')).toContainText('Gmail')
      await page.locator('footer .brand').click()
      await expect(page).toHaveURL(new RegExp('/' + lang + '$'))
    }
  })
}

test('Mobile code entry supports RTL, paste, expiry and help',async({page})=>{
 await page.setViewportSize({width:320,height:720})
 await page.addInitScript(()=>sessionStorage.setItem('otp-verify',String(Date.now())))
 await page.goto('/ar/verify?islem=verify')
 const input=page.locator('#otp')
 await expect(input).toBeVisible()
 await input.pressSequentially('123456')
 expect(await page.locator('.otpSlots').evaluate(node=>node.scrollLeft)).toBe(0)
 expect(await input.evaluate(node=>node.scrollLeft)).toBe(0)
 await input.fill('٠١٢ ٣٤٥')
 await expect(input).toHaveValue('012345')
 await expect(page.locator('.otpSlots span')).toHaveCount(6)
 await expect(page.locator('.otpHelp a')).toHaveAttribute('href','/ar/help')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.evaluate(()=>sessionStorage.removeItem('otp-verify'))
 await expect(page.locator('.otpTimer progress')).toHaveAttribute('value','0')
 await expect(page.locator('.auth form button')).toBeDisabled()
})

test('Signed-in visitors can return to their account or sign out to register',async({page})=>{
 let signedIn=true
 await page.setViewportSize({width:360,height:800})
 await page.route('**/api/campaigns',route=>route.fulfill({json:{
  profile:signedIn?{addresses:[],name:'Test'}:null,campaigns:[],recent:[],total:'0',size:0
 }}))
 await page.route('**/api/auth/logout',route=>{
  signedIn=false
  return route.fulfill({json:{ok:true}})
 })
 for(const [lang,path] of [['en','login'],['es','forgot-password'],['ar','register'],['tr','register']]){
  await page.goto('/'+lang+'/'+path)
  const card=page.locator('main .auth')
  await expect(card.locator('h2')).toBeVisible()
  await expect(card.locator('a')).toHaveAttribute('href','/'+lang+'/account')
  await expect(card.locator('button')).toBeEnabled()
  await expect(card.locator('input[name=email]')).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 }
 expect(signedIn).toBe(true)
 await page.getByRole('button',{name:'Çıkış yap ve üye ol'}).click()
 await expect(page.locator('main input[name=first]')).toBeVisible()
 await expect(page).toHaveURL(/\/tr\/register$/)
 expect(signedIn).toBe(false)
})
