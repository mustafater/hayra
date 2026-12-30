# HAYRA · Stellar Hacks Full Orbit

[Open the demo](https://hayra.onrender.com/en) · [Download the English walkthrough](https://raw.githubusercontent.com/mustafater/hayra/main/docs/hayra-demo.mp4) · [Source](https://github.com/mustafater/hayra)

## Submission description

A donor can check that money moved, but what happens when delivery is still uncertain? HAYRA offers two paths on Stellar Testnet. A direct XLM payment gives the donor an independently verifiable receipt. A separate Rust smart contract supports conditional donations. The administrator and donor approve matching release terms, including the recipient, amount, evidence digest and deadline. A mismatch blocks release.

HAYRA is designed for donors and small charities that need a shared record across languages. Its English, Turkish, Spanish and Arabic interfaces include a right-to-left layout. The prototype explores refund and family distribution scenarios using fictional data. It cannot establish inheritance rights or certify that aid was delivered. The deployment, direct payment and separate [escrow deposit](https://stellar.expert/explorer/testnet/tx/cc38c8f91aa9abdf8137205b0483f966404f66e7357460557ec432fedc71fd3b) are verifiable on Testnet. The [final administrator proposal](https://stellar.expert/explorer/testnet/tx/7f533a02537af50b95fac8faace286bbe1d9745f7129827f870b72827519d498) and [donor confirmation](https://stellar.expert/explorer/testnet/tx/78fe7c560484f7b9ff0d85570eff3bb806b0e1a85865cca8bdeb6be33ff09d09) match on all five arguments. The escrow released 1 test XLM to the demo charity. Rejection and refund scenarios are covered by local contract tests.

## Review in three minutes

1. Open the [campaign list](https://hayra.onrender.com/en#bagis) and switch languages. The free instance may take a minute to wake up. The [video](hayra-demo.mp4) uses an isolated local account and shows the payment review, an existing verified receipt and the escrow editor. The prepared payment shown during recording was never signed.
2. Open the [payment operations](https://horizon-testnet.stellar.org/transactions/e70a08aa3ffba60dceef20b678c1d2566d036c3064091ce6cf40cb52d3208455/operations) and [deployment](https://horizon-testnet.stellar.org/transactions/c6ed3f0b78a5c9b3907547a21d2394c0e36e6fc0866a958eafb11feebbacae78). Compare the recipient with the public [campaign API](https://hayra.onrender.com/api/campaigns). These records are on Stellar Testnet and may disappear after resets.
3. After installing dependencies, run [the verifier](../scripts/verify-orbit.mjs) with `node scripts/verify-orbit.mjs`. It reads Horizon, checks the payment and simulates the contract's settings query without a signature. It also compares the deployment return value while the RPC receipt is retained. For escrow `550167b2616527ab5c61b9f25731ac960adedf742e4bdb1c68415e8c1e2f2da2`, it checks the plan, deposit, consent digest, 30-day deadlines and current contract state. The verifier compares the signed call arguments and checks both native XLM transfers while RPC event history is available. The fallback plan allocated 0.6666667 and 0.3333333 test XLM to two fictional beneficiaries. Neither received funds because the charity payment completed. No account, database or email is needed.
4. To review the release rules, run `cargo test --locked --manifest-path contracts/halal-donation/Cargo.toml`. Inspect the [contract](../contracts/halal-donation/src/lib.rs) and [test cases](../contracts/halal-donation/src/test.rs). The deployed WASM matched the local release build byte for byte on 30 December 2026. Its SHA-256 digest was `c8632e8e74822518d1c0b5425f1de4b3a0c587fbd9c2d4b37a7307451344a9fd`.

## Try a new direct payment

Use a separate Testnet wallet and a mailbox you control. Follow the [guide](guide.md), check spam if needed, and never share a seed phrase or verification code. Confirm the recipient and amount in your wallet. Signing submits a new public Testnet transfer. Only use test funds. Automated escrow scheduling is outside this demo. The test reviewer and charity identities are separate keys controlled by the demo operator. They do not represent independent participants.

## Public deployment references

| Role | Stellar Testnet address |
|---|---|
| Deployment source | `GDEP2IQBSYIFIU72VVHQUGTGSJTPCL7T3WZPMCVIK7WBFYE2NLAA4G2E` |
| Demo donor | `GC3Z5MG5TX6BR6HDTJXIJDQ5JFIXRZH337AMYGM25HKSEWZJVQH3VBE7` |
| Charity | `GCTKELG4K7GXUVQALRSR5N26B6QTALZNSCKJIEQV7EMBVZIWV4FPA6QU` |
| Reviewer | `GBOV5YU3OISZW7GQFC3E7CFIAUQRPJPF4ETFHHFSW4QKGTZVR62Q7NFJ` |
| Native XLM asset contract | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

## Development and attribution

The repository starts with a [20 December snapshot](https://github.com/mustafater/hayra/commit/0f66540). Later changes include [matching approval terms](https://github.com/mustafater/hayra/commit/b8ea919), [Gmail integration](https://github.com/mustafater/hayra/commit/ed6d5f0) and [mobile verification](https://github.com/mustafater/hayra/commit/9cd0883). Commit timestamps document repository history and cannot establish when every earlier component was authored. Development and testing included assistance from OpenAI Codex.

Original HAYRA code is available under [MIT](../LICENSE). Third-party components retain their licenses. These include Stellar SDK and Freighter API (Apache-2.0), Next.js and React (MIT), Lucide (ISC), DM Sans and Manrope (OFL-1.1). See the [npm lockfile](../package-lock.json) and [Rust lockfile](../contracts/halal-donation/Cargo.lock) for versions.
