import { transparency } from '@/services/transparency'
import { json } from '@/lib/accounts'
export async function GET(request:Request) {
  try {
    const result=await transparency(new URL(request.url).searchParams)
    return result ? json(result) : json({error:'invalidFilter'},400)
  } catch { return json({error:'reportUnavailable'},503) }
}
