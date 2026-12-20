import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {sessionContext} from '@/lib/accounts'
export default async function AdminLayout({children,params}:{children:React.ReactNode,params:Promise<{lang:string}>}){
 const {lang}=await params
 const cookieStore=await cookies()
 const ctx=await sessionContext(undefined,cookieStore.get('hayra-admin')?.value)
 if(!ctx.admin)redirect('/'+lang+'/admin/login?uyari=yetki')
 return children
}
