import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk'
import type { Escrow } from '@prisma/client'
import { stroops, type Allocation } from './shares'

const net = Networks.TESTNET
const server = new rpc.Server('https://soroban-testnet.stellar.org')
export const address = (s: string) => Address.fromString(s).toScVal()
export const bytes = (s: string) => xdr.ScVal.scvBytes(Buffer.from(s, 'hex'))
const money = (n: bigint) => nativeToScVal(n, { type: 'i128' })
export const contractId = () => process.env.HAYRA_ESCROW_V2_ID || process.env.HAYRA_ESCROW_ID || ''
export const contracts = () => [
  ...new Set(
    [contractId(), process.env.HAYRA_ESCROW_ID || ''].filter((id) => StrKey.isValidContract(id)),
  ),
]
export const isV2 = (id: string) => !!id && id === process.env.HAYRA_ESCROW_V2_ID
export function settings() {
  const { ADMIN_WALLET: admin, STELLAR_RECIPIENT: charity, HAYRA_REVIEWER: reviewer } = process.env
  if (
    !admin ||
    !reviewer ||
    !charity ||
    !StrKey.isValidContract(contractId()) ||
    ![admin, reviewer, charity].every((s) => StrKey.isValidEd25519PublicKey(s)) ||
    new Set([admin, reviewer, charity]).size !== 3
  )
    return null
  return { admin, charity, reviewer, asset: Asset.native().contractId(net) }
}
function invocation(
  actor: string,
  id: string,
  action: string,
  args: xdr.ScVal[],
  account = new Account(actor, '0'),
) {
  return new TransactionBuilder(account, { networkPassphrase: net, fee: BASE_FEE })
    .addOperation(new Contract(id).call(action, ...args))
    .setTimeout(180)
    .build()
}
async function view(d: Escrow, fn: string, args: xdr.ScVal[]) {
  const response = await server.simulateTransaction(invocation(d.donor, d.contract, fn, args))
  if (!rpc.Api.isSimulationSuccess(response) || !response.result) throw Error('RPC')
  return { ledger: response.latestLedger, value: scValToNative(response.result.retval) }
}
export async function checkSettings(d: Escrow) {
  const expected = settings()
  if (!expected || !contracts().includes(d.contract)) throw Error('CONFIG')
  const { value } = await view(d, 'settings', [])
  if (Object.entries(expected).some(([key, v]) => value[key] !== v)) throw Error('CONFIG')
}
export async function snapshot(d: Escrow) {
  const { ledger, value } = await view(d, 'get_status', [bytes(d.id)])
  if (!value) return null
  if (value.donor !== d.donor || value.amount !== stroops(d.amount)) throw Error('Mismatch')
  const date = (n: bigint) => (n ? new Date(Number(n) * 1000) : null)
  return {
    ledger,
    state: String(value.state),
    consent: Buffer.from(value.consent).toString('hex'),
    proof: value.proof ? Buffer.from(value.proof).toString('hex') : null,
    report: value.report ? Buffer.from(value.report).toString('hex') : null,
    due: date(value.due),
    expires: date(value.expires),
    appeal: date(value.appeal),
    plan: value.plan as [string, bigint][],
  }
}
export function parameters(
  d: Escrow,
  action: string,
  actor: string,
  plan: Allocation[],
  commitment: string,
) {
  const id = bytes(d.id)
  const payments = xdr.ScVal.scvVec(
    plan.map((p) => xdr.ScVal.scvVec([address(p.address), money(BigInt(p.stroops))])),
  )
  const amount = money(stroops(d.amount))
  switch (action) {
    case 'create_donation':
      return [id, address(d.donor), amount, payments, bytes(commitment)]
    case 'update_beneficiaries':
      return [id, payments, bytes(commitment)]
    case 'deposit':
      return [id, bytes(d.consent), amount]
    case 'report_death':
      return [id, bytes(commitment)]
    case 'evidence':
    case 'confirm_completion': {
      const args = [id, bytes(action === 'evidence' ? commitment : d.proof!)]
      if (!isV2(d.contract)) return args
      const config = settings()
      if (!config || !d.due || config.admin === d.donor) throw Error('CONFIG')
      return [
        ...args,
        address(config.charity),
        amount,
        nativeToScVal(BigInt(Math.floor(d.due.getTime() / 1000)), { type: 'u64' }),
      ]
    }
    case 'verify_death':
      return [id, bytes(d.report!), bytes(d.consent)]

    case 'dispute':
      return [id, address(actor)]
    case 'refund':
    case 'reject_report':
    case 'distribute':
      return [id]
    default:
      throw Error('Action')
  }
}
export async function prepareCall(
  d: Escrow,
  actor: string,
  action: string,
  plan: Allocation[],
  commitment: string,
) {
  await checkSettings(d)
  const account = await server.getAccount(actor)
  if (['deposit', 'create_donation', 'update_beneficiaries'].includes(action)) {
    await Promise.all(
      [...plan.map((p) => p.address), settings()!.charity].map((a) => server.getAccount(a)),
    )
  }
  const tx = invocation(
    actor,
    d.contract,
    action,
    parameters(d, action, actor, plan, commitment),
    account,
  )
  return server.prepareTransaction(tx)
}
export { server, net }
