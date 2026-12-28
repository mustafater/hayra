import {translate} from './i18n'
import {gmailHost,sendGmail} from './gmail'
import {origin} from './origin'
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import nodemailer from 'nodemailer'
import type {MailConfig,PrismaClient} from '@prisma/client'

export const localMode=process.env.LOCAL_MAIL==='1'&&!process.env.SMTP_URL&&origin==='http://localhost:'+(process.env.PORT||'3000')
export function mailKey(){
 const key=process.env.MAIL_KEY||''
 if(!/^[0-9a-f]{64}$/i.test(key))throw Error('MAIL_KEY')
 return Buffer.from(key,'hex')
}
export function seal(password:string,email:string){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',mailKey(),iv)
 cipher.setAAD(Buffer.from(email))
 const data=Buffer.concat([cipher.update(password,'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')
}
export function open(config:Pick<MailConfig,'email'|'encrypted'>){
 const data=Buffer.from(config.encrypted,'base64')
 const cipher=createDecipheriv('aes-256-gcm',mailKey(),data.subarray(0,12))
 cipher.setAAD(Buffer.from(config.email))
 cipher.setAuthTag(data.subarray(12,28))
 return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8')
}
type Settings=Pick<MailConfig,'name'|'email'|'host'|'port'>
function transport(c:Settings,pass:string){
 if(c.host!=='smtp.gmail.com'||![465,587].includes(c.port))throw Error('SMTP')
 return nodemailer.createTransport({host:c.host,port:c.port,secure:c.port===465,requireTLS:true,
 auth:{user:c.email,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000})
}
function smtpFailure(error:unknown,fallback='Gmail bağlantısı doğrulanamadı. Ayarlar değiştirilmedi.'){
 const details=error&&typeof error==='object'?error as {code?:string,originalCode?:string,responseCode?:number,timeoutType?:string}:{}
 const codes=[details.code,details.originalCode].filter((code):code is string=>typeof code==='string')
 const response=details.responseCode
 if(details.timeoutType||codes.includes('ETIMEDOUT'))return 'Gmail SMTP bağlantısı zaman aşımına uğradı. İnternet bağlantısını ve seçili portu kontrol edin.'
 if(codes.some(code=>['EDNS','ENOTFOUND','EAI_AGAIN'].includes(code)))return 'Gmail SMTP sunucusunun adresi çözümlenemedi. DNS bağlantısını kontrol edin.'
 if(codes.some(code=>/^(ETLS$|EREQUIRETLS$|ERR_TLS_|ERR_SSL_|CERT_|UNABLE_TO_|SELF_SIGNED_|DEPTH_ZERO_)/.test(code)))return 'Gmail SMTP TLS doğrulaması başarısız oldu. Port ve sunucu sertifikası kontrol edilmeli.'
 if(response&&response>=400&&response<500)return 'Gmail geçici olarak işlemi kabul etmedi. Bir süre sonra tekrar deneyin.'
 if(codes.some(code=>['EAUTH','ENOAUTH','EOAUTH2'].includes(code))||response===534||response===535||response===538)return 'Gmail kimlik doğrulamayı reddetti. Gönderici adresini ve o hesap için oluşturulan uygulama şifresini kontrol edin.'
 if(codes.some(code=>['ECONNECTION','ESOCKET','ECONNREFUSED','ECONNRESET','EHOSTUNREACH','ENETUNREACH','EPIPE','EPERM','EACCES','ERR_ACCESS_DENIED'].includes(code)))return 'Gmail SMTP sunucusuna bağlantı kurulamadı. Ağ bağlantısını ve portu kontrol edin.'
 if(response||codes.includes('EPROTOCOL'))return 'Gmail SMTP sunucusu işlemi reddetti. Gönderici hesabını ve SMTP ayarlarını kontrol edin.'
 return fallback
}

class SmtpDeliveryError extends Error {}
export async function reserve(db:PrismaClient,id:string){
 return db.$transaction(async tx=>{
  // PostgreSQL holds this row lock until the timestamps are committed.
  const row=await tx.mailLimit.upsert({where:{id},create:{id},update:{updated:new Date()}})
  const now=Date.now()
  const times=(row.times as number[]).filter(t=>t>now-600000)
  const until=Math.max((times.at(-1)||0)+60000,times.length>=4?times[0]+600000:0)
  if(until>now)return Math.ceil((until-now)/1000)
  await tx.mailLimit.update({where:{id},data:{times:[...times,now]}})
  return 0
 })
}
export async function deliver(db:PrismaClient,email:string,purpose:string,code?:string,lang='tr'){
 const t=(s:string)=>translate(lang,s)
 const config=await db.mailConfig.findUnique({where:{id:1}})
 const subject=purpose==='escrow'?t('Helal Bağış'):purpose==='test'?t('Bağlantı testi'):purpose==='reset'?t('Şifre yenileme kodu'):t('Üyelik doğrulama kodu')
 const text='HAYRA · '+subject+'\n\n'+(purpose==='escrow'?t(code||'')+'\n'+origin+'/'+lang+'/halal':code?
 t('Doğrulama kodunuz: ')+code+'\n\n'+t('Kod 10 dakika geçerlidir. İşlemi başlattığınız tarayıcıda girin. Kimseyle paylaşmayın. Bu işlemi siz başlatmadıysanız iletiyi dikkate almayın.'):
 t('HAYRA posta ayarlarından gönderilen test iletisidir.'))
 if(!config&&localMode){
  if(purpose==='test')throw Error('SMTP')
  await mkdir('.local-mail',{recursive:true,mode:0o700})
  const tag=createHash('sha256').update(email).digest('hex').slice(0,10)
  await writeFile('.local-mail/'+Date.now()+'-'+tag+'.txt',email+'\n'+text,{mode:0o600,flag:'wx'})
  return
 }
 if(!config&&(!process.env.SMTP_URL||!process.env.MAIL_FROM))throw Error('SMTP')
 const gmail=config?.host===gmailHost
 const event=await db.mailEvent.create({data:{purpose}})
 let result='unknown'
 let failure:SmtpDeliveryError|undefined
 try{
  if(gmail){
   await sendGmail(JSON.parse(open({...config,email:gmailHost+config.email})),{name:config.name,address:config.email},email,subject,text)
   result='accepted'
  }else{
  const sender=config?transport(config,open(config)):nodemailer.createTransport(process.env.SMTP_URL!)
  const info=await sender.sendMail({from:config?{name:config.name,address:config.email}:process.env.MAIL_FROM,to:email,subject:'HAYRA · '+subject,text})
  result=info.accepted.length?'accepted':'failed'
  }
 }catch(e){
  const error=e&&typeof e==='object'?e as {responseCode?:number,code?:string}:{}
  if(error.responseCode||['EAUTH','EDNS','EENVELOPE','ETLS'].includes(error.code||''))result='failed'
  failure=new SmtpDeliveryError(gmail?'gmailFailed':smtpFailure(e,'Test gönderimi doğrulanamadı. Bağlantıyı kontrol edin.'))
 }
 await db.mailEvent.update({where:{id:event.id},data:{result}})
 if(result!=='accepted')throw failure||Error('SMTP')
}
export async function mailStats(db:PrismaClient){
 const c=await db.mailConfig.findUnique({where:{id:1},select:{email:true,name:true,host:true,port:true,updated:true}})
 const today=new Date(Date.now()+10800000)
 today.setUTCHours(0,0,0,0)
 const start=today.getTime()-10800000
 const periods=await Promise.all([start,start-6*86400000,0].map(async t=>{
  const counts=await db.mailEvent.groupBy({by:['result'],where:{created:{gte:new Date(t)}},_count:true})
  return Object.fromEntries(counts.map(r=>[r.result,r._count]))
 }))
 const events=await db.mailEvent.findMany({take:30,orderBy:{created:'desc'}})
 return {apiOnly:!!process.env.HAYRA_DEMO_KEY,config:c,periods,events,local:!c&&localMode}
}
function testRecipient(value:unknown){
 if(typeof value!=='string'||/[\r\n\0]/.test(value))return null
 const address=value.trim()
 const parts=address.split('@')
 if(address.length>254||parts.length!==2)return null
 const [local,domain]=parts
 if(local.length>64||!local.split('.').every(s=>/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(s)))return null
 const labels=domain.split('.')
 if(labels.length<2||!labels.every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s)))return null
 return address
}
export async function manageMail(db:PrismaClient,b:Record<string,string>){
 if(b.action==='mailStats')return mailStats(db)
 const old=await db.mailConfig.findUnique({where:{id:1}})
 if(b.action==='mailTest'){
  if(!old)return {error:'Önce Gmail ayarlarını kaydedin.'}
  const recipient=testRecipient(b.recipient)
  if(!recipient)return {error:'Tek bir geçerli test alıcısı girin.'}
  const wait=await reserve(db,'test')
  if(wait)return {error:'Yeni test için '+wait+' saniye bekleyin.'}
  try{await deliver(db,recipient,'test',undefined,b.lang);return {message:'Gmail, '+recipient+' adresine gönderilen test iletisini kabul etti. Teslimi alıcının gelen kutusundan kontrol edin.'}}
  catch(e){return {error:e instanceof SmtpDeliveryError?e.message:'Test gönderimi doğrulanamadı. Bağlantıyı kontrol edin.'}}
 }
 if(process.env.HAYRA_DEMO_KEY)return {error:'gmailRender'}
 const name=String(b.name||'').trim(),email=String(b.email||'').toLowerCase().trim()
 const host=String(b.host||'').trim().toLowerCase(),port=Number(b.port)
 if(typeof b.name!=='string'||!name||name.length>70||/[\r\n\0]/.test(name))return {error:'Gönderici adı gerekli ve en fazla 70 karakter olmalı.'}
 if(typeof b.email!=='string'||!testRecipient(email)||!/@(?:gmail|googlemail)\.com$/.test(email))return {error:'Gönderici olarak tam Gmail adresinizi girin. Test alıcısı ayrı alana yazılır.'}
 if(host!=='smtp.gmail.com'||![465,587].includes(port))return {error:'smtp.gmail.com için 465 veya 587 kullanın.'}
 if(b.secret!==undefined&&typeof b.secret!=='string')return {error:'Google tarafından oluşturulan 16 karakterli uygulama şifresini girin.'}
 let pass=(b.secret||'').replace(/[\s\u200b]/gu,'')
 if(!pass&&old?.host==='smtp.gmail.com'&&old.email===email){
  try{pass=open(old)}catch{return {error:'Kayıtlı uygulama şifresi okunamadı. Gmail uygulama şifresini yeniden girin.'}}
 }
 if(!/^[a-z0-9]{16}$/i.test(pass))return {error:'Google tarafından oluşturulan 16 karakterli uygulama şifresini girin.'}
 const settings={name,email,host,port}
 try{await transport(settings,pass).verify()}catch(e){return {error:smtpFailure(e)}}
 if(b.action==='mailSave'){
  const config={...settings,encrypted:seal(pass,email)}
  await db.mailConfig.upsert({where:{id:1},create:{id:1,...config},update:config})
 }
 return {message:b.action==='mailSave'?'Gmail bağlantısı doğrulandı ve ayarlar kaydedildi.':'Gmail bağlantısı doğrulandı. Ayarlar henüz kaydedilmedi.'}
}
