import type {Escrow} from '@prisma/client'
export function reminder(d: Escrow, now: number) {
  const appeal = d.state === 'appeal'
  if (!appeal && d.state !== 'held') return
  const refundable = d.due && now >= d.due.getTime()
  const deadline = appeal ? d.appeal : refundable ? d.expires : d.due
  if (!deadline) return
  const days = Math.ceil((deadline.getTime() - now) / 86400000)
  if (days <= 0) return 'distribute'
  if ([7, 3, 1].includes(days)) return (appeal ? 'appeal' : refundable ? 'gift' : 'due') + days
  if (refundable && !appeal) return 'refundOpen'
}
