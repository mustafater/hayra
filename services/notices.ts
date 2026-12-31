import {db} from '../lib/accounts'
import {reminder} from '../lib/reminders'
import {localMode} from '../lib/mail'
import {mailContent} from '../lib/mail-content'

// Uses only recorded states. No signing keys, network calls or outbound mail.
export async function refreshNotices(owner:string,now=Date.now()){
  const plans=await db.escrow.findMany({where:{owner,state:{in:['held','appeal']},ledger:{gt:0}}})
  const rows=plans.flatMap(d=>{
    const key=reminder(d,now)
    const messages:string[]=[]
    if(key)messages.push(key==='distribute'?'distributionReady':key)
    if(d.state==='held'&&d.proof&&d.due&&now<d.due.getTime())messages.push('approvalNeeded')
    return messages.map(message=>({
      id:d.id+':'+message+(message==='approvalNeeded'?':'+d.proof:''),
      escrowId:d.id,message,
    }))
  })
  if(rows.length)await db.escrowNotice.createMany({data:rows,skipDuplicates:true})
}
export async function inbox(owner:string){
  const where={escrow:{owner}}
  const [rows,unread]=await db.$transaction([
    db.escrowNotice.findMany({where,select:{id:true,escrowId:true,created:true,message:true,readAt:true},
      orderBy:[{readAt:{sort:'asc',nulls:'first'}},{created:'desc'}],take:50}),
    db.escrowNotice.count({where:{...where,readAt:null}})
  ])
  return {rows,unread,preview:localMode}
}
export async function markRead(owner:string,id:string){
  return db.escrowNotice.updateMany({where:{id,escrow:{owner},readAt:null},data:{readAt:new Date()}})
}
export async function previewMail(owner:string,id:string,lang:string){
  if(!localMode)return null
  const row=await db.escrowNotice.findFirst({where:{id,escrow:{owner}},select:{message:true}})
  if(!row)return null
  const {subject,text,html}=mailContent('escrow','escrow_'+row.message,lang)
  return {subject,text,html:html.replace("cid:mark@hayra","/hayra-mail.png")}
}

// Opt-in preview job for the isolated demo. Never calls deliver() or escrow tick().
export async function localPreviews(){
  if(!localMode)throw Error('Local mail required')
  const {mkdir,writeFile}=await import('node:fs/promises')
  const {createHash}=await import('node:crypto')
  const dir='.local-mail/escrow'
  await mkdir(dir,{recursive:true,mode:0o700})
  const owners=await db.escrow.findMany({distinct:['owner'],select:{owner:true}})
  let count=0
  for(const {owner} of owners){
    const member=await db.member.findUnique({where:{id:owner},select:{locale:true,suspended:true}})
    if(!member||member.suspended)continue
    await refreshNotices(owner)
    const {rows}=await inbox(owner)
    for(const row of rows){
      const preview=await previewMail(owner,row.id,member.locale||'tr')
      if(!preview)continue
      const name=createHash('sha256').update(row.id).digest('hex')
      await writeFile(dir+'/'+name+'.html',preview.html,{mode:0o600})
      await writeFile(dir+'/'+name+'.txt',preview.text,{mode:0o600})
      count++
    }
  }
  return {count}
}
