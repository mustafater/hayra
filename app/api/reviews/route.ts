import {NextRequest} from 'next/server'
import {context,json} from '@/lib/accounts'
import {acceptsOrigin} from '@/lib/origin'
import {myReview,saveReview} from '@/services/reviews'

export async function GET(req:NextRequest){
  const {user}=await context(req)
  return user?json(await myReview(user.id)):json({},401)
}
export async function POST(req:NextRequest){
  if(!acceptsOrigin(req.headers.get('origin')))return json({},403)
  const {user}=await context(req)
  if(!user)return json({},401)
  const raw=await req.text()
  if(raw.length>8192)return json({},413)
  let input
  try{input=JSON.parse(raw)}catch{return json({},400)}
  const status=await saveReview(user.id,input)
  return json({ok:status===200},status)
}
