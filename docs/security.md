# Güvenlik kontrolü / Security review

Yerel kontrollerin kapsamı aşağıdadır. Yayın öncesi açık maddeleri doğrulayın ve yönetici paneline kanıt bağlantılarını ekleyin.
Local checks cover the cases below. Complete pending reviews against the deployed revision before submission.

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
