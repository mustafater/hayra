#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
config=$(node --input-type=module <<'NODE'
import {Asset,Networks,StrKey} from '@stellar/stellar-sdk'
const {ADMIN_WALLET:admin,STELLAR_RECIPIENT:charity,HAYRA_REVIEWER:reviewer}=process.env
const keys=[admin,charity,reviewer]
if(new Set(keys).size!==3||!keys.every(k=>k&&StrKey.isValidEd25519PublicKey(k)))throw Error('Three distinct Testnet public keys required')
console.log(JSON.stringify({admin,charity,reviewer,asset:Asset.native().contractId(Networks.TESTNET)}))
NODE
)
cd contracts/halal-donation
cargo test --locked
cargo build --locked --target wasm32v1-none --release
if [[ "${1:-}" != "--publish-testnet" ]]; then
 echo 'Local checks only'
 exit 0
fi
stellar contract deploy --network testnet --source hayra-deploy --wasm target/wasm32v1-none/release/halal_donation.wasm -- --c "$config"
