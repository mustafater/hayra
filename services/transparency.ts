import { db } from '../lib/accounts'

export type Dashboard = {
  reviews: {average:number;count:number}|null
  updated: string
  totals: {total:string; paid:string; held:string; refunded:string; family:string; donors:number;members:number; count:number}
  regions: {dispatchCountry:string|null; country:string|null; campaign:string; amount:string; count:number}[]
  series: {day:string; amount:string}[]
  recent: {hash:string; amount:string; date:string; campaign:string}[]
}

export async function transparency(params:URLSearchParams) {
  const campaign=params.get('campaign') || null
  const period=params.get('period') || 'day'
  const from=params.get('from') || null
  const to=params.get('to') || null
  const valid=(s:string|null)=>!s || (/^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s)
  if(!['day','week','month'].includes(period) || (campaign&&!/^[a-z0-9-]{1,40}$/.test(campaign))
    || !valid(from)|| !valid(to)|| (from&&to&&from>to)) return null

  // Group by funding date (UTC). Each contribution has exactly one current disposition.
  const [result]=await db.$queryRaw<{report:Dashboard}[]>`
  WITH funds AS (
    SELECT campaign,country,"dispatchCountry","memberId",wallet,amount::numeric AS value,'paid' AS outcome,hash,created AS funded,created AS paid_at
    FROM "Donation" WHERE stage>=0
    UNION ALL
    SELECT e.campaign,e.country,e."dispatchCountry",e.owner,e.donor,e.amount::numeric,
      CASE WHEN e.state='completed' THEN 'paid' WHEN e.state='refunded' THEN 'refunded'
           WHEN e.state IN ('inherited','gift') THEN 'family' ELSE 'held' END,
      release.hash,coalesce(deposit.created,e.created),release.created
    FROM "Escrow" e
    LEFT JOIN LATERAL (SELECT created FROM "EscrowOp" WHERE "escrowId"=e.id AND action='deposit'
      AND status='SUCCESS' ORDER BY created LIMIT 1) deposit ON true
    LEFT JOIN LATERAL (SELECT hash,created FROM "EscrowOp" WHERE "escrowId"=e.id AND action='confirm_completion'
      AND status='SUCCESS' ORDER BY created LIMIT 1) release ON e.state='completed'
    WHERE e.state IN ('held','review','appeal','disputed','return','completed','refunded','gift','inherited')
      AND e.ledger>0
  ), filtered AS (
    SELECT * FROM funds WHERE (${campaign}::text IS NULL OR campaign=${campaign})
      AND (${from}::date IS NULL OR funded>=${from}::date)
      AND (${to}::date IS NULL OR funded<${to}::date+1)
  ), regions AS (
    SELECT country,"dispatchCountry",campaign,sum(value)::text AS amount,count(*) AS count FROM filtered GROUP BY country,"dispatchCountry",campaign
  ), series AS (
    SELECT date_trunc(${period},funded)::date AS day,sum(value)::text AS amount FROM filtered GROUP BY 1 ORDER BY 1
  ), recent AS (
    SELECT hash,campaign,value::text AS amount,paid_at AT TIME ZONE 'UTC' AS date
    FROM filtered WHERE outcome='paid' AND hash IS NOT NULL ORDER BY paid_at DESC LIMIT 12
  )
  SELECT json_build_object('updated',now(),'totals',json_build_object(
    'total',coalesce(sum(value),0)::text,'paid',coalesce(sum(value) FILTER(WHERE outcome='paid'),0)::text,
    'held',coalesce(sum(value) FILTER(WHERE outcome='held'),0)::text,
    'refunded',coalesce(sum(value) FILTER(WHERE outcome='refunded'),0)::text,
    'family',coalesce(sum(value) FILTER(WHERE outcome='family'),0)::text,
    'members',count(DISTINCT "memberId") FILTER (WHERE outcome='paid' AND EXISTS
      (SELECT 1 FROM "Member" m WHERE m.id=filtered."memberId" AND NOT m.suspended)),
    'donors',count(DISTINCT wallet),'count',count(*)),
    'reviews',(SELECT CASE WHEN count(*)>=5 THEN json_build_object('average',round(avg(r.rating),1),'count',count(*)) END
      FROM "ProductReview" r JOIN "Member" m ON m.id=r."memberId" WHERE NOT m.suspended),
    'regions',coalesce((SELECT json_agg(regions) FROM regions),'[]'),
    'series',coalesce((SELECT json_agg(series ORDER BY day) FROM series),'[]'),
    'recent',coalesce((SELECT json_agg(recent ORDER BY date DESC) FROM recent),'[]')
  ) AS report FROM filtered`
  return result.report
}
