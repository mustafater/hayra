import { db } from '../lib/accounts'
import { xlm } from '../lib/shares'
const day = 86400000
type Activity = { member: string; wallet: string; date: Date; n: number; amount: bigint }
export function summarize(rows: Activity[], days: number, now = new Date()) {
  const today = Math.floor(now.getTime() / day)
  const users = new Map<string, Set<number>>()
  const wallets = new Set<string>()
  const series = Array.from({ length: days }, (_, i) => ({
    date: new Date((today - days + 1 + i) * day).toISOString().slice(0, 10),
    count: 0,
  }))
  let amount = 0n
  for (const row of rows) {
    const age = today - Math.floor(row.date.getTime() / day)
    if (age < 0) continue
    if (!users.has(row.member)) users.set(row.member, new Set())
    users.get(row.member)!.add(age)
    if (age < days) {
      wallets.add(row.wallet)
      series[days - 1 - age].count += row.n
      amount += row.amount
    }
  }
  const cohorts = [...users.values()].map((set) => ({
    set,
    first: Math.max(...set),
    last: Math.min(...set),
  }))
  const active = (n: number) => cohorts.filter((c) => c.last < n).length
  function retention(n: number) {
    const eligible = cohorts.filter((c) => c.first >= n)
    return eligible.length
      ? Math.round((100 * eligible.filter((c) => c.set.has(c.first - n)).length) / eligible.length) + '%'
      : '—'
  }
  return {
    series,
    stats: {
      DAU: active(1),
      WAU: active(7),
      MAU: active(30),
      D1: retention(1),
      D7: retention(7),
      D30: retention(30),
      transactions: series.reduce((n, d) => n + d.count, 0),
      volume: xlm(amount),
      wallets: wallets.size,
    },
  }
}
export async function metrics(days: number) {
  const rows = await db.$queryRaw<Activity[]>`
 WITH activity AS (
 SELECT "memberId" AS member, wallet, created, amount::numeric FROM "Donation" WHERE stage>=0 AND "memberId" IS NOT NULL
 UNION ALL
 SELECT e.owner, e.donor, o.created,e.amount::numeric FROM "EscrowOp" o JOIN "Escrow" e ON e.id=o."escrowId" WHERE o.status='SUCCESS' AND o.action='deposit'
 )
 SELECT member,wallet,date_trunc('day',a.created) AS date,count(*)::int AS n,
 (sum(amount)*10000000)::bigint AS amount FROM activity a JOIN "Member" m ON m.id=member
 WHERE NOT m.suspended AND m.email !~* '@(.*[.])?(test|invalid|example[.](com|org|net))$'
 GROUP BY 1,2,3`
  const summary = summarize(rows, days)
  const [balance] = await db.$queryRaw<
    { n: bigint }[]
  >`SELECT (coalesce(sum(amount::numeric),0)*10000000)::bigint AS n FROM "Escrow" WHERE state IN ('held','review','appeal','disputed','return')`
  const since = new Date((Math.floor(Date.now() / day) - days + 1) * day)
  const outcomes = await db.escrowOp.groupBy({
    by: ['status'],
    where: { created: { gte: since }, status: { in: ['SUCCESS', 'FAILED'] } },
    _count: true,
  })
  const total = outcomes.reduce((n, r) => n + r._count, 0)
  const responses = await db.feedback.findMany({ select: { wallet: true, consent: true, status: true } })
  const eligible = participantsFor(rows, responses, since)
  return {
    series: summary.series,
    stats: {
      ...summary.stats,
      balance: xlm(balance.n),
      success: total
        ? Math.round((100 * (outcomes.find((x) => x.status === 'SUCCESS')?._count || 0)) / total) + '%'
        : '—',
    },
    ...eligible,
  }
}

// A refusal takes precedence over previous permission. Multiple wallets never increase one member's count.
export function participantsFor(
  rows: Activity[],
  responses: { wallet: string; consent: boolean; status: string }[],
  since: Date,
) {
  const blocked = new Set(responses.filter((x) => !x.consent).map((x) => x.wallet))
  const accepted = new Set(
    responses.filter((x) => x.status !== 'open' && !blocked.has(x.wallet)).map((x) => x.wallet),
  )
  const active = new Map<string, string>(),
    all = new Map<string, string>()
  for (const r of rows) {
    if (!accepted.has(r.wallet)) continue
    all.set(r.member, r.wallet)
    if (r.date >= since) active.set(r.member, r.wallet)
  }
  return { participants: [...new Set(active.values())], allParticipants: [...new Set(all.values())] }
}
