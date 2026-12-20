import 'dotenv/config'
import { setTimeout as wait } from 'node:timers/promises'
const token = process.env.HAYRA_CRON_TOKEN
if (!token || token.length < 32) throw Error('HAYRA_CRON_TOKEN')
const endpoint = new URL('/api/escrow/tick', 'http://127.0.0.1:' + (process.env.HAYRA_PORT || 3100))
for (;;) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers: { authorization: 'Bearer ' + token },
    })
    if (!response.ok) throw Error()
    const { errors } = await response.json()
    if (errors) console.error('HAYRA escrow errors:', errors)
  } catch {
    console.error('HAYRA escrow worker request failed')
  }
  await wait(60000)
}
