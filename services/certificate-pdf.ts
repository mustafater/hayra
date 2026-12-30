import {join} from 'node:path'
import { GlobalFonts, PDFDocument, Path2D } from '@napi-rs/canvas'
import QRCode from 'qrcode'
import { translate, type Lang } from '../lib/i18n'
import { explorer, type Certificate } from './certificates'

export function qrMatrix(url:string){
  return QRCode.create(url,{errorCorrectionLevel:'M'}).modules
}

export function certificatePdf(data:Certificate,lang:Lang,origin:string){
  const t=(key:string)=>translate(lang,key)
  const url=origin+'/'+lang+'/verify/'+data.hash
  const qr=qrMatrix(url)
  const doc=new PDFDocument({title:'HAYRA · '+t('certificateTitle'),author:'HAYRA'})
  GlobalFonts.registerFromPath(join(process.cwd(),'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),'Hayra')
  const c=doc.beginPage(600,840)
  const green='#075b4c',gold='#af7d2c'
  c.fillStyle='#fffdf7'
  c.fillRect(0,0,600,840)
  for(const inset of [18,24]){
    c.strokeStyle=inset===18?green:gold
    c.strokeRect(inset,inset,600-2*inset,840-2*inset)
  }
  c.save()
  c.translate(270,53)
  c.fillStyle=green
  c.fill(new Path2D('M31 2C25 20 2 29 13 44Q19 54 32 54C-9 66-7 26 31 2M33 3C35 18 56 25 56 39Q54 55 32 56Q51 46 45 30Z'))
  c.fillStyle=gold
  c.fill(new Path2D('M29 48Q9 35 38 20Q43 39 29 48'))
  c.restore()
  function text(value:string,y:number,size:number,color=green){
    c.fillStyle=color
    c.textAlign='center'
    c.direction=/[\u0600-\u06ff]/.test(value)?'rtl':'ltr'
    c.font=size+'px Hayra'
    c.fillText(value,300,y,506)
  }
  text('H A Y R A',140,21)
  text('STELLAR TESTNET',172,11,gold)
  text(t('certificateTitle'),237,32)
  text(data.title,284,18)
  text(data.amount+' XLM',351,32)
  text(new Date(data.date).toISOString().slice(0,19).replace('T',' ')+' UTC',383,13)
  text(t('certificateValid'),423,15)
  text(t('certificateNumber'),466,12,gold)
  text(data.hash,489,11)
  const scale=142/qr.size
  c.fillStyle='white'
  c.fillRect(210,508,180,180)
  c.fillStyle='#062921'
  for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++){
    if(qr.get(y,x))c.fillRect(229+x*scale,527+y*scale,scale+.08,scale+.08)
  }
  c.annotateLinkUrl(210,508,390,688,url)
  text(t('certificateScan'),710,13)
  text(t('certificateExplorer')+' ↗',742,13,gold)
  c.annotateLinkUrl(135,720,465,755,explorer(data.hash))
  text(t('certificateNotice'),790,11)
  doc.endPage()
  return doc.close()
}
