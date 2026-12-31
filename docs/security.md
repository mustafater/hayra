# Güvenlik kontrolü / Security review

Yerel kontrollerin kapsamı aşağıdadır. Yayın öncesi açık maddeleri doğrulayın ve yönetici paneline kanıt bağlantılarını ekleyin.
Local checks cover the cases below. Complete pending reviews against the deployed revision before release.

| Control | Local evidence | Release review |
|---|---|---|
| Signature, network, expiry, replay | [Account tests](../tests/accounts.test.ts) | Repeat with Testnet wallets and target origin |
| Roles and cookies | [Admin](../tests/admin.spec.ts), [private APIs](../tests/readiness.spec.ts) | Check HTTPS, sign-out and stream revocation |
| Limits | OTP cooldown, mail limits and workbook row limit | Set proxy body, request and connection limits |
| CSRF | Same-origin JSON checks on authenticated writes | Check deployment proxy and cross-origin requests |
| XSS | Text rendering and HTTPS evidence validation | Review CSP, uploaded documents and browser escaping |
| Secrets | [Encrypted feedback and tamper checks](../tests/insights.test.ts) | Validate key storage, rotation and restricted backups |
| Contract | [Authorization, deadline, replacement, refund and payout tests](../contracts/halal-donation/src/test.rs) | Independent review, compare deployed WASM and settings |
| Dependencies | Locked npm and Cargo dependencies | Run npm audit and cargo audit, review advisories and record resolutions |
| Recovery | Additive SQL tested on a disposable old schema | Perform a full isolated restore and compare counts |

## Kurtarma tatbikatı / Recovery rehearsal

Use a restricted location outside the checkout. Set PGHOST, PGPORT, PGUSER and PGDATABASE for the source and use a protected password file. Choose a unique empty local restore database. Never point the restore at the source.

```sh
umask 077
pg_dump --format=custom --file="$HOME/hayra-review.dump"
pg_restore --list "$HOME/hayra-review.dump" >/dev/null
createdb hayra_restore_review && pg_restore --exit-on-error --no-owner --dbname=hayra_restore_review "$HOME/hayra-review.dump"
```

Compare member, donation, escrow and event counts. Verify decryption offline with the corresponding key and no mail or transaction worker. Keep names, addresses, OTPs, XDR, access tokens, documents and database URLs out of evidence. Redact logs before sharing. Record reviewer, date, revision and findings. No external audit or live restore is claimed.

## Bağımlılık incelemesi / Dependency review

31 December 2026 · npm audit reports 18 affected packages after the dependency update, down from 55. The runtime and full reports overlap. Neither reports critical or high findings. Four moderate and fourteen low findings remain in wallet dependencies. The two underlying packages are `stream-json` via `jayson` and `elliptic` via `secp256k1`. Recheck the parent packages before upgrading. Jayson uses the CommonJS stream parser API. Verify WalletConnect pairing, rejection and signing on a dedicated Testnet account before replacing its dependencies.

Cargo audit still reports `RUSTSEC-2026-0387` for `crypto-bigint 0.5.5` in the Soroban host dependency tree. The package was absent from the normal `wasm32v1-none` tree. The advisory remains open for host tooling. The security workflow reports it separately from the application test suite. The locked curve25519-dalek 4.x dependency was updated to 4.1.4.

```bash
npm audit
npm audit --omit=dev
cd contracts/halal-donation
cargo audit --file Cargo.lock
cargo tree --locked -i crypto-bigint
cargo tree --locked --target wasm32v1-none --edges normal
```

## Bağımsız inceleme kapsamı / Independent review brief

An independent reviewer should record the Git revision, compiled WASM checksum, SDK version and Testnet contract ID. Reproduce the tests in an isolated environment. Check that the donor and administrator authorize the same amount, recipient, deadline and evidence. Test replacement of evidence, simultaneous refund and release attempts, duplicate execution, the exact start and end of each window, disputes during death review, rounding and failed transfers. Confirm that no path can pay twice. Document any unresolved finding, affected operation, severity, correction and retest. Do not share private keys, personal records or production credentials.

Bağımsız inceleme henüz yapılmadı. İnceleyen kişi sürüm ve sözleşme kimliğini kaydetmeli, çift onayı, belge değişikliğini, süre sınırlarını, itirazı ve mükerrer ödeme engelini yalıtılmış ortamda doğrulamalıdır. Kalan bulguları ve tekrar testlerini belgeleyin.
