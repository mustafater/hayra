import { Address, Networks, TransactionBuilder, scValToNative } from '@stellar/stellar-sdk'
import { db, context } from '../lib/accounts'
import { contracts, isV2 } from '../lib/escrow-chain'
import { matches } from '../lib/domain.mjs'
import { stroops } from '../lib/shares'
import type { Lang } from '../lib/i18n'

type Session = Awaited<ReturnType<typeof context>>
async function horizon(path:string){
  const response=await fetch('https://horizon-testnet.stellar.org/transactions/'+path,{signal:AbortSignal.timeout(8000),cache:'no-store'})
  if(!response.ok)throw Error('Horizon unavailable')
  return response.json()
}
export const explorer=(hash:string)=>'https://stellar.expert/explorer/testnet/tx/'+hash

export async function certificate(hash:string, lang:Lang, session?:Session) {
  if(!/^[a-f0-9]{64}$/.test(hash)) return null
  const direct=await db.donation.findUnique({where:{hash},select:{
    id:true,stage:true,memberId:true,wallet:true,recipient:true,amount:true,campaign:true,hash:true,consent:true
  }})
  const op=direct?null:await db.escrowOp.findUnique({where:{hash},select:{
    status:true,action:true,actor:true,escrow:{select:{id:true,contract:true,state:true,amount:true,
      campaign:true,owner:true,donor:true,proof:true,due:true}}
  }})
  const escrow=op?.escrow
  if(direct){
    if(direct.stage<0)return null
    if(session){
      if(!session.user)return null
      if(direct.memberId ? direct.memberId!==session.user.id : !session.addresses.includes(direct.wallet))return null
      if(!direct.memberId&&direct.consent&&!await db.disclosure.findFirst({
        where:{memberId:session.user.id,donationId:direct.id,state:'approved'}
      }))return null
    }
  }else if(!escrow||op?.action!=='confirm_completion'||op.status!=='SUCCESS'||escrow.state!=='completed'
    ||op.actor!==escrow.donor||!contracts().includes(escrow.contract)
    ||(session&&(session.user?.id!==escrow.owner||!session.addresses.includes(escrow.donor))))return null
  const record=direct||escrow!
  const tx=await horizon(hash)
  if(!tx.successful||tx.hash!==hash||tx.operation_count!==1)return null
  if(direct){
    const ops=await horizon(hash+'/operations')
    if(!matches(direct,tx,ops._embedded.records[0]))return null
  }else if(escrow){
    const envelope=TransactionBuilder.fromXDR(tx.envelope_xdr,Networks.TESTNET)
    const call=envelope.operations[0]
    if(envelope.hash().toString('hex')!==hash||call.type!=='invokeHostFunction'||tx.source_account!==escrow.donor
      ||(call.source??tx.source_account)!==escrow.donor||call.func.switch().name!=='hostFunctionTypeInvokeContract')return null
    const fn=call.func.invokeContract()
    if(Address.fromScAddress(fn.contractAddress()).toString()!==escrow.contract||fn.functionName().toString()!=='confirm_completion')return null
    const args=fn.args().map(v=>scValToNative(v))
    if(args[0]?.toString('hex')!==escrow.id||args[1]?.toString('hex')!==escrow.proof)return null
    if(isV2(escrow.contract)&&(args.length!==5||args[3]!==stroops(escrow.amount)
      ||Number(args[4])*1000!==escrow.due?.getTime()))return null
  }
  const campaign=await db.campaign.findUnique({where:{id:record.campaign},select:{
    title:true,translations:{where:{locale:lang},select:{title:true}}
  }})
  return {hash,amount:record.amount,date:tx.created_at,kind:direct?'direct':'escrow',
    title:campaign?.translations[0]?.title||campaign?.title||record.campaign}
}
export type Certificate=NonNullable<Awaited<ReturnType<typeof certificate>>>
