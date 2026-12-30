import { certificate } from '@/services/certificates'
import { json } from '@/lib/accounts'
import { locale } from '@/lib/i18n'

export async function GET(req:Request,{params}:{params:Promise<{certificateId:string}>}){
  try {
    const data=await certificate((await params).certificateId,locale(new URL(req.url).searchParams.get('lang')))
    return data?json(data):json({error:'invalidCertificate'},404)
  }catch{return json({error:'checkUnavailable'},503)}
}
