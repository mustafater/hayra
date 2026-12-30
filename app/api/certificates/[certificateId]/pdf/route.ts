import { NextRequest } from 'next/server'
import { certificate } from '@/services/certificates'
import { certificatePdf } from '@/services/certificate-pdf'
import { context,json,origin } from '@/lib/accounts'
import { locale } from '@/lib/i18n'

export async function GET(req:NextRequest,{params}:{params:Promise<{certificateId:string}>}){
  try {
    const session=await context(req)
    if(!session.user)return json({error:'login'},401)
    const lang=locale(req.nextUrl.searchParams.get('lang'))
    const data=await certificate((await params).certificateId,lang,session)
    if(!data)return json({error:'invalidCertificate'},404)
    const pdf=await certificatePdf(data,lang,origin)
    return new Response(new Uint8Array(pdf),{headers:{
      'Content-Type':'application/pdf','Cache-Control':'private, no-store',
      'Content-Disposition':'attachment; filename="HAYRA-'+data.hash.slice(0,16)+'.pdf"'
    }})
  }catch{return json({error:'checkUnavailable'},503)}
}
