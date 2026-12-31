import {NextRequest} from 'next/server'
import {context,json} from '@/lib/accounts'
import {acceptsOrigin} from '@/lib/origin'
import {inbox,markRead,previewMail,refreshNotices} from '@/services/notices'

export async function POST(req:NextRequest){
  if(!acceptsOrigin(req.headers.get('origin')))return json({},403)
  const {user}=await context(req)
  if(!user)return json({},401)
  const body=await req.json().catch(()=>null)
  if(body?.action==='refresh')await refreshNotices(user.id)
  else if(typeof body?.id!=='string'||body.id.length>256)return json({},400)
  else if(body.action==='read')await markRead(user.id,body.id)
  else if(body.action==='preview'){
    const mail=await previewMail(user.id,body.id,body.lang)
    return mail?json(mail):json({},404)
  }else return json({},400)
  return json(await inbox(user.id))
}
