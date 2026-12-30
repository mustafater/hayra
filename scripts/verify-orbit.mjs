// Read-only verification of HAYRA's Stellar Hacks submission. No signing keys required.
import assert from 'node:assert/strict'
import { Asset, Contract, Horizon, Networks, TransactionBuilder, rpc, scValToNative } from '@stellar/stellar-sdk'
import { matches } from '../lib/domain.mjs'

const horizon = new Horizon.Server('https://horizon-testnet.stellar.org')
const server = new rpc.Server('https://soroban-testnet.stellar.org')
const contract = new Contract('CBQXXF6LW4FPZ4TUSJDFOOLCMTVRCWAJVTJLRKUQMEO25VXAV52IJYZE')
const deployment = 'c6ed3f0b78a5c9b3907547a21d2394c0e36e6fc0866a958eafb11feebbacae78'
const payment = {
  wallet: 'GC3Z5MG5TX6BR6HDTJXIJDQ5JFIXRZH337AMYGM25HKSEWZJVQH3VBE7',
  recipient: 'GCTKELG4K7GXUVQALRSR5N26B6QTALZNSCKJIEQV7EMBVZIWV4FPA6QU',
  hash: 'e70a08aa3ffba60dceef20b678c1d2566d036c3064091ce6cf40cb52d3208455',
  amount: '1.0000000',
}
const transaction = hash => horizon.transactions().transaction(hash).call()
const [tx, ops, deploy, account] = await Promise.all([
  transaction(payment.hash),
  horizon.operations().forTransaction(payment.hash).call(),
  transaction(deployment),
  horizon.loadAccount(payment.wallet),
])
assert(matches(payment, tx, ops.records[0]), 'Unexpected payment')
assert(deploy.successful && deploy.source_account === 'GDEP2IQBSYIFIU72VVHQUGTGSJTPCL7T3WZPMCVIK7WBFYE2NLAA4G2E')
// RPC transaction history is shorter than Horizon history.
const receipt = await server.getTransaction(deployment)
if (receipt.status === 'NOT_FOUND') {
  console.warn('RPC receipt unavailable. Check the deployment link separately.')
} else {
  assert.equal(receipt.status, 'SUCCESS')
  assert.equal(scValToNative(receipt.returnValue), contract.contractId())
}
const read = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET })
  .addOperation(contract.call('settings')).setTimeout(60).build()
const simulation = await server.simulateTransaction(read)
assert(rpc.Api.isSimulationSuccess(simulation) && simulation.result, 'Cannot read escrow settings')
assert.deepEqual(scValToNative(simulation.result.retval), {
  admin: 'GBYV7KDU6F7JOCXKZ6NJZCSGCIRY2MRO36HH7RCYJ2RC4E27LYFJAYND',
  charity: payment.recipient,
  reviewer: 'GBOV5YU3OISZW7GQFC3E7CFIAUQRPJPF4ETFHHFSW4QKGTZVR62Q7NFJ',
  asset: Asset.native().contractId(Networks.TESTNET),
})
console.log('Testnet escrow settings verified', contract.contractId())
console.log('Deployment', deploy.created_at, deployment)
console.log('Direct donation', tx.created_at, payment.amount, 'XLM', tx.hash)
