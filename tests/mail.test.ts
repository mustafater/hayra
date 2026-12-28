import {expect,test,vi} from 'vitest'
import {deliver,manageMail,mailStats} from '../lib/mail'
import nodemailer from 'nodemailer'
import {randomBytes} from 'node:crypto'
import type {PrismaClient,MailConfig} from '@prisma/client'

test('Gmail doğrulama, ayar koruması, sırlar ve sayaçlar',async()=>{
 vi.stubEnv('MAIL_KEY',randomBytes(32).toString('hex'))
 const verify=vi.fn().mockResolvedValue(true)
 const sendMail=vi.fn().mockResolvedValue({accepted:['test@example.invalid']})
 const create=vi.spyOn(nodemailer,'createTransport').mockReturnValue({verify,sendMail} as any)
 let config:MailConfig|null=null
 const results:string[]=[]
 let times:number[]=[]
 const reserveSlot=vi.fn(async()=>({times}))
 const db={
  $transaction:(fn:any)=>fn({mailLimit:{upsert:reserveSlot,update:({data}:any)=>{times=data.times}}}),
  mailConfig:{
   findUnique:async({select}:any)=>{
    if(!select||!config)return config
    return Object.fromEntries(Object.entries(config).filter(([k])=>select[k]))
   },
   upsert:async({create}:any)=>{config=create}
  },
  mailEvent:{
   create:async()=>({id:results.push('unknown')-1}),
   update:async({where,data}:any)=>{results[where.id]=data.result},
   groupBy:async()=>results.map(result=>({result,_count:1})),
   findMany:async()=>[]
  }
 } as unknown as PrismaClient
 const input={action:'mailSave',name:'Hayra',email:'test@gmail.com',host:'smtp.gmail.com',port:'587',secret:randomBytes(8).toString('hex')}
 try{
 expect(await manageMail(db,input)).toHaveProperty('message')
 expect(JSON.stringify(config)).not.toContain(input.secret)
 const saved=config
 verify.mockRejectedValueOnce(Error('invalid'))
 expect(await manageMail(db,{...input,name:'Other'})).toHaveProperty('error')
 expect(config).toBe(saved)
 expect(results).toEqual([])
 await deliver(db,'test@example.invalid','verify','000001')
 expect(create).toHaveBeenLastCalledWith(expect.objectContaining({auth:{user:input.email,pass:input.secret},requireTLS:true}))
 sendMail.mockRejectedValueOnce({responseCode:550}).mockRejectedValueOnce({code:'ETIMEDOUT'})
 for(let i=0;i<2;i++)await expect(deliver(db,'test@example.invalid','reset','000002')).rejects.toThrow()
 const stats=await mailStats(db)
 expect(stats.periods[2]).toEqual({accepted:1,unknown:1,failed:1})
 expect(stats.config).not.toHaveProperty('encrypted')
 expect(JSON.stringify(stats)).not.toContain(input.secret)
 for(const [lang,subject] of [['en','Verify your email address'],['es','Verifica tu correo electrónico'],['ar','تأكيد عنوان بريدك الإلكتروني']]){
  await deliver(db,'test@example.invalid','verify','123456',lang)
  expect(sendMail).toHaveBeenLastCalledWith(expect.objectContaining({
   subject:'HAYRA – '+subject,
   text:expect.stringContaining('123456')
  }))
 }
 const action='mailTest'
 sendMail.mockClear()
 for(const recipient of ['',' ','hatalı','a@b','a@-b.com','a..b@test.com','a@b.com,b@c.com','a@b.com;b@c.com','a@b.com\r\nBcc: b@c.com']){
  expect(await manageMail(db,{action,recipient})).toHaveProperty('error')
 }
 expect(reserveSlot).not.toHaveBeenCalled()
 expect(sendMail).not.toHaveBeenCalled()
 for(const recipient of ['a@gmail.com','a@hotmail.com','a@outlook.com','a+test@firma.com.tr']){
  times=[] // Independent cases, each with a fresh rate window.
  expect(await manageMail(db,{action,recipient:' '+recipient+' '})).toHaveProperty('message')
  const mail=sendMail.mock.lastCall![0]
  expect(mail.to).toBe(recipient)
  expect(mail.from.address).toBe(input.email)
  expect(mail.text).not.toContain('Doğrulama kodunuz')
  expect(config).toBe(saved)
  for(const purpose of ['verify','reset']){
   await deliver(db,recipient,purpose,'123456')
   expect(sendMail).toHaveBeenLastCalledWith(expect.objectContaining({to:recipient,text:expect.stringContaining('123456')}))
  }
 }
 expect(await manageMail(db,{action,recipient:'other@example.com'})).toHaveProperty('error')
 expect(sendMail).toHaveBeenCalledTimes(12)
 expect(results.filter(s=>s==='accepted')).toHaveLength(16)
 times=[]
 sendMail.mockRejectedValueOnce({code:'EAUTH',responseCode:535,message:'PRIVATE SMTP RESPONSE'})
 expect(await manageMail(db,{action,recipient:'test@example.invalid'})).toEqual({
  error:'Gmail kimlik doğrulamayı reddetti. Gönderici adresini ve o hesap için oluşturulan uygulama şifresini kontrol edin.'
 })
 expect(config).toBe(saved)
 }finally{vi.restoreAllMocks();vi.unstubAllEnvs()}
})

test.each(['tr','en','es','ar'])('%s üyelik ve parola iletileri',async lang=>{
 const {translate}=await import('../lib/i18n')
 vi.stubEnv('SMTP_URL','smtp://example.invalid')
 vi.stubEnv('MAIL_FROM','test@example.invalid')
 vi.resetModules()
 const {deliver}=await import('../lib/mail')
 const sendMail=vi.fn().mockResolvedValue({accepted:['to@example.invalid']})
 vi.spyOn(nodemailer,'createTransport').mockReturnValue({sendMail} as any)
 const db={mailConfig:{findUnique:async()=>null},mailEvent:{
  create:async()=>({id:1}),update:async()=>({})
 }} as unknown as PrismaClient
 try{
  for(const [purpose,key] of [['verify','mail.verify'],['reset','mail.reset']]){
   await deliver(db,'to@example.invalid',purpose,'123456',lang)
   const message=sendMail.mock.lastCall![0]
   expect(message.subject).toBe('HAYRA – '+translate(lang,key))
   expect(message.text).toContain(translate(lang,'Doğrulama kodunuz: ')+'123456')
  }
 }finally{vi.restoreAllMocks();vi.unstubAllEnvs()}
})

test('Gmail formu ve SMTP hataları ayrılır, başarısız doğrulama kayıtlı ayarları korur',async()=>{
 vi.stubEnv('MAIL_KEY',randomBytes(32).toString('hex'))
 const verify=vi.fn().mockResolvedValue(true)
 const create=vi.spyOn(nodemailer,'createTransport').mockReturnValue({verify} as any)
 let saved:MailConfig|null=null
 const upsert=vi.fn(async({create}:any)=>{
  saved={...create,updated:new Date()}
  return saved
 })
 const db={mailConfig:{findUnique:async()=>saved,upsert}} as unknown as PrismaClient
 const password='abcdefghijklmnop'
 const input={action:'mailSave',name:'HAYRA',email:'sender@gmail.com',host:'smtp.gmail.com',port:'465',
  secret:' abcd\u00a0efgh\tijkl\u200bm nop\n'}
 try{
  expect(await manageMail(db,{...input,name:''})).toEqual({error:'Gönderici adı gerekli ve en fazla 70 karakter olmalı.'})
  expect(await manageMail(db,{...input,email:'recipient@hotmail.com'})).toEqual({error:'Gönderici olarak tam Gmail adresinizi girin. Test alıcısı ayrı alana yazılır.'})
  expect(await manageMail(db,{...input,email:'bad..address@gmail.com'})).toHaveProperty('error')
  expect(await manageMail(db,{...input,port:'25'})).toEqual({error:'smtp.gmail.com için 465 veya 587 kullanın.'})
  expect(await manageMail(db,{...input,secret:'too-short'})).toEqual({error:'Google tarafından oluşturulan 16 karakterli uygulama şifresini girin.'})
  expect(create).not.toHaveBeenCalled()
  expect(upsert).not.toHaveBeenCalled()

  expect(await manageMail(db,{...input,action:'mailVerify'})).toHaveProperty('message')
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({port:465,secure:true,requireTLS:true,auth:{user:input.email,pass:password}}))
  expect(upsert).not.toHaveBeenCalled()
  expect(await manageMail(db,{...input,port:'587'})).toHaveProperty('message')
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({port:587,secure:false,requireTLS:true,auth:{user:input.email,pass:password}}))
  const previous=saved
  expect(upsert).toHaveBeenCalledTimes(1)

  const cases=[
   [{code:'EAUTH',responseCode:535},'Gmail kimlik doğrulamayı reddetti. Gönderici adresini ve o hesap için oluşturulan uygulama şifresini kontrol edin.'],
   [{responseCode:534},'Gmail kimlik doğrulamayı reddetti. Gönderici adresini ve o hesap için oluşturulan uygulama şifresini kontrol edin.'],
   [{code:'EDNS'},'Gmail SMTP sunucusunun adresi çözümlenemedi. DNS bağlantısını kontrol edin.'],
   [{code:'ESOCKET',originalCode:'CERT_HAS_EXPIRED'},'Gmail SMTP TLS doğrulaması başarısız oldu. Port ve sunucu sertifikası kontrol edilmeli.'],
   [{code:'ETLS'},'Gmail SMTP TLS doğrulaması başarısız oldu. Port ve sunucu sertifikası kontrol edilmeli.'],
   [{code:'ETIMEDOUT'},'Gmail SMTP bağlantısı zaman aşımına uğradı. İnternet bağlantısını ve seçili portu kontrol edin.'],
   [{code:'ESOCKET',originalCode:'ECONNREFUSED'},'Gmail SMTP sunucusuna bağlantı kurulamadı. Ağ bağlantısını ve portu kontrol edin.'],
   [{code:'EAUTH',responseCode:454},'Gmail geçici olarak işlemi kabul etmedi. Bir süre sonra tekrar deneyin.'],
   [{code:'EPROTOCOL',responseCode:550},'Gmail SMTP sunucusu işlemi reddetti. Gönderici hesabını ve SMTP ayarlarını kontrol edin.'],
   [{},'Gmail bağlantısı doğrulanamadı. Ayarlar değiştirilmedi.']
  ] as const
  for(const [error,message] of cases){
   for(const action of ['mailVerify','mailSave']){
    verify.mockRejectedValueOnce({...error,message:'PRIVATE SMTP RESPONSE',response:'PRIVATE SMTP RESPONSE'})
    expect(await manageMail(db,{...input,action})).toEqual({error:message})
    expect(saved).toBe(previous)
   }
  }
  expect(upsert).toHaveBeenCalledTimes(1)
  expect(await manageMail(db,{...input,action:'mailVerify',secret:''})).toHaveProperty('message')
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({auth:{user:input.email,pass:password}}))
  expect(await manageMail(db,{...input,action:'mailVerify',email:'another@gmail.com',secret:''})).toHaveProperty('error')
  expect(saved).toBe(previous)
 }finally{vi.restoreAllMocks();vi.unstubAllEnvs()}
})

test.each(['tr','en','es','ar'])('%s mail alternatives and safe links',async lang=>{
 const {mailContent}=await import('../lib/mail-content')
 for(const purpose of ['verify','reset','test','escrow']){
  const {subject,html,text}=mailContent(purpose,purpose==='escrow'?'escrow_due1':'001234',lang)
  expect(subject).not.toContain('001234')
  expect(subject).not.toContain('mail.')
  expect(html).toContain('dir="'+(lang==='ar'?'rtl':'ltr')+'"')
  expect(html).toContain('cid:mark@hayra')
  for(const part of [html,text]){
   expect(part).toContain('/'+lang+'/help')
   expect(part).toContain('/'+lang+'/privacy')
   expect(part.includes('001234')).toBe(['verify','reset'].includes(purpose))
   expect(part.includes('/'+lang+'/halal')).toBe(purpose==='escrow')
  }
 }
 expect(mailContent('escrow','<script>',lang).html).not.toContain('<script>')
 expect(()=>mailContent('verify','12345',lang)).toThrow()
})
