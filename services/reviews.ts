import {db} from '../lib/accounts'
import {seal,open} from './feedback'

export async function canReview(memberId:string){
  const direct=await db.donation.findFirst({where:{memberId,stage:{gte:0}},select:{id:true}})
  if(direct)return true
  return !!await db.escrow.findFirst({where:{owner:memberId,state:'completed',ledger:{gt:0},
    operations:{some:{action:'confirm_completion',status:'SUCCESS'}}},select:{id:true}})
}
export function validReview(value:unknown):value is {rating:number;ease:number;note:string}{
  if(!value||typeof value!=='object')return false
  const {rating,ease,note}=value as Record<string,unknown>
  return [rating,ease].every(v=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=5)
    && typeof note==='string'&&note.length<=1000
}
export async function saveReview(memberId:string,input:unknown){
  if(!validReview(input))return 400
  if(!await canReview(memberId))return 403
  const fields={rating:input.rating,ease:input.ease,note:seal('review:'+memberId,input.note.trim())}
  await db.productReview.upsert({where:{memberId},create:{memberId,...fields},update:fields})
  return 200
}
function unpack({memberId,rating,ease,note,updated}:{memberId:string;rating:number;ease:number;note:string;updated:Date}){
  return {rating,ease,updated,note:open<string>('review:'+memberId,note)}
}
export async function myReview(memberId:string){
  if(!await canReview(memberId))return {eligible:false}
  const row=await db.productReview.findUnique({where:{memberId}})
  return {eligible:true,review:row?unpack(row):null}
}
export async function reviewHistory(){
  return (await db.productReview.findMany({orderBy:{updated:'desc'}})).map(unpack)
}
