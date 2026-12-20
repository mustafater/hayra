import {NextRequest, NextResponse} from 'next/server'
import {sessionContext} from '../lib/accounts'
import {preferred} from '../lib/i18n'
const redirects:Record<string,string>={"/giris":"/login","/kayit":"/register","/hesabim":"/account","/sifremi-unuttum":"/forgot-password","/dogrula":"/verify","/admin":"/admin","/#bagis":"/donate","/#seffaf":"#seffaf","/":"","/dogrula?islem=":"/verify?islem=","/?uyari=yetki":"?uyari=yetki"}
export async function legacy(req:NextRequest){
 const u=req.nextUrl.clone()
 const {user}=await sessionContext(req.cookies.get('hayra')?.value)
 const lang=preferred(user?.locale,req.cookies.get('language')?.value,req.headers.get('accept-language'))
 u.pathname='/'+lang+(redirects[u.pathname]||'')
 return new NextResponse(null,{status:307,headers:{Location:u.pathname+u.search,'Cache-Control':'private, no-store'}})
}