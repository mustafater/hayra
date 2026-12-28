import 'dotenv/config'
import { setTimeout as wait } from 'node:timers/promises'
const token = process.env.HAYRA_CRON_TOKEN
if (!token || token.length < 32) throw Error('HAYRA_CRON_TOKEN')
const url = new URL('/api/monitor', 'http://127.0.0.1:' + (process.env.HAYRA_PORT || 3100))
for (;;) {
  try {
    const result = await fetch(url, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token },
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
    })
    if (!result.ok) throw Error()
  } catch {
    console.error('HAYRA monitoring unavailable')
  }
  await wait(15000)
}
