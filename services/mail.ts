import {manageMail} from '../lib/mail'
import {db, json, fail, context} from '../lib/accounts'
import {NextRequest} from 'next/server'

type Context=Awaited<ReturnType<typeof context>>

export async function mail(req:NextRequest,b:Record<string,any>,ctx:Context){
 const {user,admin,profile,addresses,googleId,devMail}=ctx
 if(['mailStats','mailSave','mailVerify','mailTest'].includes(b.action)){
  if(!admin)return fail('Kurulum yetkisi yok veya süresi doldu. Yönetici cüzdanıyla yeniden giriş yapın.',403)
  try{
   const result=await manageMail(db,b)
   return 'error' in result&&result.error?fail(result.error):json(result)
  }catch{return fail('Posta ayarları okunamadı. Sunucu anahtarını kontrol edin.',503)}
 }
 return fail('Geçersiz istek')
}
