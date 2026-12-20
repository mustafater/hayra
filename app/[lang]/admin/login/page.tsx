import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {sessionContext} from '@/lib/accounts'
import {AdminLogin} from '@/components/AdminLogin'

export default async function Page({params}:{params:Promise<{lang:string}>}){
 const {lang}=await params
 const cookieStore=await cookies()
 const ctx=await sessionContext(undefined,cookieStore.get('hayra-admin')?.value)
 if(ctx.admin)redirect('/'+lang+'/admin')
 return <AdminLogin/>
}
