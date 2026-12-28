import { db } from '../lib/accounts'
import { contracts } from '../lib/escrow-chain'
import { indexAll } from './indexer'
export async function sample(kind: string, status: number, start: number) {
  try {
    await db.healthSample.create({ data: { kind, status, ms: Date.now() - start } })
  } catch {
    console.error('HAYRA telemetry unavailable')
  }
}
export async function measure<T extends Response>(run: () => Promise<T>) {
  const start = Date.now()
  try {
    const res = await run()
    await sample('API', res.status, start)
    return res
  } catch {
    await sample('API', 500, start)
    throw Error('API')
  }
}
export async function probe() {
  async function check(kind: string, run: () => Promise<unknown>) {
    const start = Date.now()
    try {
      await run()
      await sample(kind, 200, start)
    } catch {
      await sample(kind, 503, start)
    }
  }
  await Promise.all([
    check('PostgreSQL', () => db.$queryRaw`SELECT 1`),
    check('Horizon', async () => {
      const r = await fetch('https://horizon-testnet.stellar.org/', {
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      })
      if (!r.ok) throw Error()
    }),
    check('RPC', async () => {
      const r = await fetch('https://soroban-testnet.stellar.org', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }),
        signal: AbortSignal.timeout(5000),
      })
      if ((await r.json()).result?.status !== 'healthy') throw Error()
    }),
    ...(contracts().length ? [check('indexer', indexAll)] : []),
  ])
  await db.healthSample.deleteMany({ where: { created: { lt: new Date(Date.now() - 7 * 86400000) } } })
}
export async function monitoring() {
  const start = Date.now()
  await db.$queryRaw`SELECT 1`
  const ms = Date.now() - start
  const since = new Date(Date.now() - 86400000)
  const [samples, api, errors, mail, failures, cursors] = await Promise.all([
    db.healthSample.findMany({
      where: { kind: { not: 'API' } },
      orderBy: { created: 'desc' },
      take: 40,
    }),
    db.healthSample.aggregate({
      where: { kind: 'API', created: { gte: since } },
      _count: true,
      _avg: { ms: true },
    }),
    db.healthSample.count({ where: { kind: 'API', created: { gte: since }, status: { gte: 400 } } }),
    db.mailEvent.findFirst({ orderBy: { created: 'desc' }, select: { result: true, created: true } }),
    db.escrowOp.count({ where: { status: 'FAILED', created: { gte: since } } }),
    db.chainCursor.findMany({ select: { updated: true, ledger: true } }),
  ])
  return {
    stats: {
      PostgreSQL: ms + ' ms',
      API: api._count ? Math.round(api._avg.ms || 0) + ' ms' : '—',
      errorRate: api._count ? ((100 * errors) / api._count).toFixed(1) + '%' : '—',
      failures,
      mail: mail?.result || '—',
      worker: samples[0] ? Math.floor((Date.now() - samples[0].created.getTime()) / 1000) + ' s' : '—',
      lag: cursors.length
        ? Math.round(Math.max(...cursors.map((c) => Date.now() - c.updated.getTime())) / 1000) + ' s'
        : '—',
    },
    samples,
  }
}
