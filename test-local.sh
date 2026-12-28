#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
# Use a unique database, local mail and a private network port inside the runner.
export MAIL_KEY=$(openssl rand -hex 32)
db="hayra_test_$(openssl rand -hex 8)"
docker compose exec -T postgres createdb -U hayra "$db"
cleanup() {
 docker compose exec -T postgres dropdb -U hayra "$db"
}
trap cleanup EXIT
docker compose run --rm --no-deps -T -e TARGET="$db" -e LOCAL_MAIL=1 -e SMTP_URL= -e HAYRA_ESCROW_V2_ID= -e HAYRA_ESCROW_ID= -e HAYRA_RELAYER_SECRET= -e LIVE_TESTNET=0 -e GOOGLE_CLIENT_ID= web bash -ec '
 export DATABASE_URL="${DATABASE_URL%/*}/$TARGET"
 export HAYRA_TEST_ADMIN_SECRET=$(node -e "console.log(require(\"@stellar/stellar-sdk\").Keypair.random().secret())")
 export ADMIN_WALLET=$(node -e "console.log(require(\"@stellar/stellar-sdk\").Keypair.fromSecret(process.env.HAYRA_TEST_ADMIN_SECRET).publicKey())")
 node_modules/.bin/prisma db push --skip-generate
 node seed.mjs
 node_modules/.bin/vitest run tests/unit.test.ts tests/mail.test.ts tests/accounts.test.ts tests/insights.test.ts tests/indexer.test.ts
 npm run e2e
'
