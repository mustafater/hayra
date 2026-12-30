// Read-only verification of HAYRA's Stellar Hacks submission. No signing keys required.
import assert from 'node:assert/strict'
import { Address, Asset, Contract, Horizon, Networks, StrKey, TransactionBuilder, rpc, scValToNative } from '@stellar/stellar-sdk'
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

// The direct payment above and the escrow below have distinct transaction IDs.
const escrowId = '550167b2616527ab5c61b9f25731ac960adedf742e4bdb1c68415e8c1e2f2da2'
async function invocation(hash, method, signer) {
  const record = await transaction(hash)
  assert(record.successful && record.source_account === signer)
  const envelope = TransactionBuilder.fromXDR(record.envelope_xdr, Networks.TESTNET)
  assert.equal(envelope.hash().toString('hex'), hash)
  assert.equal(envelope.operations.length, 1)
  const [op] = envelope.operations
  assert.equal(op.type, 'invokeHostFunction')
  assert.equal(op.source ?? envelope.source, signer)
  const call = op.func.invokeContract()
  assert.equal(Address.fromScAddress(call.contractAddress()).toString(), contract.contractId())
  assert.equal(call.functionName().toString(), method)
  assert.equal(scValToNative(call.args()[0]).toString('hex'), escrowId)
  console.log(method, record.created_at, hash)
  return { hash, args: call.args(), timestamp: BigInt(Date.parse(record.created_at) / 1000) }
}
const plan = await invocation('1605c9499000b550b8ed8ef3b3dfe93d9f230289add5d8f01a86b247e85549ec', 'create_donation', payment.wallet)
const deposit = await invocation('cc38c8f91aa9abdf8137205b0483f966404f66e7357460557ec432fedc71fd3b', 'deposit', payment.wallet)
const [, donor, amount, shares, consent] = plan.args.map(v => scValToNative(v))
assert.equal(donor, payment.wallet)
assert.equal(amount, 10_000_000n)
assert.deepEqual(shares.map(([, value]) => value), [6_666_667n, 3_333_333n])
assert.deepEqual(scValToNative(deposit.args[1]), consent)
assert.equal(scValToNative(deposit.args[2]), amount)
const query = new TransactionBuilder(account, { fee: '100', networkPassphrase: Networks.TESTNET })
  .addOperation(contract.call('get_status', plan.args[0])).setTimeout(60).build()
const response = await server.simulateTransaction(query)
assert(rpc.Api.isSimulationSuccess(response) && response.result, 'Cannot read escrow')
const state = scValToNative(response.result.retval)
assert.equal(state.donor, donor)
assert.equal(state.amount, amount)
assert.deepEqual(state.plan, shares)
assert.deepEqual(state.consent, consent)
assert.equal(state.due, deposit.timestamp + 30n * 86400n)
assert.equal(state.expires, state.due + 30n * 86400n)
console.log('Escrow', escrowId, state.state, 'Evidence recorded:', Boolean(state.proof))

// A replacement evidence call supersedes the previous proposal for this escrow.
const admin = 'GBYV7KDU6F7JOCXKZ6NJZCSGCIRY2MRO36HH7RCYJ2RC4E27LYFJAYND'
const previous = await invocation('3ff2a0d6bfc83006205783ac8542affd6898c8d5ed25e7c6fa532ac19483d372', 'evidence', admin)
const proposal = await invocation('7f533a02537af50b95fac8faace286bbe1d9745f7129827f870b72827519d498', 'evidence', admin)
assert(previous.timestamp < proposal.timestamp && proposal.timestamp < state.due)
assert.notDeepEqual(scValToNative(previous.args[1]), state.proof)
assert.deepEqual(proposal.args.map(v => scValToNative(v)), [
  scValToNative(plan.args[0]), state.proof, payment.recipient, amount, state.due,
])

// Use the confirmed operation's events, independent of later balance changes.
async function verifyTransfer(operation, from, to) {
  const receipt = await server.getTransaction(operation.hash)
  if (receipt.status === 'NOT_FOUND') {
    console.warn('RPC event history unavailable for', operation.hash)
    return
  }
  assert.equal(receipt.status, 'SUCCESS')
  const events = receipt.resultMetaXdr.v4().operations()[0].events()
  const transfers = events.filter(event =>
    event.contractId() && StrKey.encodeContract(event.contractId()) === Asset.native().contractId(Networks.TESTNET)
    && scValToNative(event.body().v0().topics()[0]) === 'transfer')
  assert.equal(transfers.length, 1)
  const body = transfers[0].body().v0()
  assert.deepEqual(body.topics().map(v => scValToNative(v)), ['transfer', from, to, 'native'])
  assert.equal(scValToNative(body.data()), amount)
  console.log('Verified 1 test XLM transfer', from, '→', to)
}
await verifyTransfer(deposit, donor, contract.contractId())
const release = await invocation('78fe7c560484f7b9ff0d85570eff3bb806b0e1a85865cca8bdeb6be33ff09d09', 'confirm_completion', donor)
assert.equal(state.state, 'completed')
assert(proposal.timestamp < release.timestamp && release.timestamp < state.due)
assert.deepEqual(release.args.map(v => v.toXDR('base64')), proposal.args.map(v => v.toXDR('base64')))
await verifyTransfer(release, contract.contractId(), payment.recipient)
