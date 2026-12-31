# Mimari ve işletim / Architecture and operations

```mermaid
flowchart LR
  Wallet[Freighter] -->|signed Testnet XDR| Web[Next.js]
  Web -->|direct payment| H[Horizon]
  Web -->|contract call| R[Stellar RPC]
  R --> E[Escrow v2]
  E -->|transfer| A[XLM Stellar Asset Contract]
  Worker[Monitor] -->|Bearer| Web
  Web -->|getEvents| R
  Web -->|events and cursor in one transaction| DB[(PostgreSQL)]
  DB --> Web
  Web -->|protected SSE refresh| Panel[Admin]
```

## Ödeme / Payment

TR · Doğrudan ödemede sunucu imzalı işlemi Horizon üzerinden karşılaştırır. Emanet v2'de yönetici teslim PDF'ini yükler. Belgeye rastgele değer eklenerek özet üretilir. Yönetici ve bağışçı aynı beş alanı farklı cüzdanlarla ayrı işlemlerde onaylar. İkinci onaydan sonra sözleşme XLM sözleşmesini çağırır. Yeni özet eski onayı geçersiz kılar. Süre dolduğunda mevcut iade ve dağıtım kuralları geçerlidir.

EN · Direct payments are reconciled against Horizon. Escrow v2 uses two contract authorizations in separate transactions. The admin signs evidence and the donor confirms the identical tuple of escrow ID, salted proof digest, charity, stroops and UTC deadline. The contract checks both roles, immutable record fields, active proof and ledger time before transferring via the native XLM SAC. A replacement proof supersedes the old one. Refund, dispute and beneficiary paths remain independent. This is contract-level multi-party approval, distinct from changing a Stellar account threshold.

Keep the old ID in `HAYRA_ESCROW_ID`. Set a distinct `HAYRA_ESCROW_V2_ID` for new records with the same asset, admin, charity and reviewer. Keep both IDs available while records are outstanding. The deployment script defaults to local checks. Only its explicit `--publish-testnet` switch uses the operator's configured CLI identity. Never use mainnet keys. There is no custom token or liquidity pool.

## Veri ve uç noktalar / Data and endpoints

| Route | Method | Purpose |
|---|---|---|
| /api/admin/insights/metrics?days=30 | GET | 7, 30 or 90 UTC days |
| /api/admin/insights/events | GET | Latest 100 indexed events |
| /api/admin/insights/stream | GET | Admin SSE heartbeat and refresh |
| /api/admin/insights/monitoring | GET | Service samples, API performance, last mail result |
| /api/admin/insights/feedback | GET, POST | Restricted decrypted responses, import or update |
| /api/admin/insights/security, /api/admin/insights/project-status | GET, POST | Reviewed HTTPS evidence by checklist key |
| /api/monitor | POST | Private worker probe and indexing |

TR · Yönetim uç noktaları imzalı yönetici oturumu ister. Yazma istekleri aynı kaynaktan JSON olmalıdır. İzleme için en az 32 karakterlik HAYRA_CRON_TOKEN ve web sunucusuyla aynı HAYRA_PORT değerini ayarlayın. Ayrı terminalde `npm run monitor` çalıştırın. İzleyici ödeme veya e-posta göndermez.

EN · With a matching port and private worker token, run `npm run monitor` alongside a long-lived Node server. Every 15 seconds the worker checks PostgreSQL, Testnet Horizon and RPC. For each configured contract it reads up to 100 events per pass starting within the latest 10,000 ledgers or available retention window. Only successful matching escrow events enter the index. A unique event ID, atomic cursor update and duplicate suppression protect retries. The read model never authorizes payment. On a retention gap indexing stops. Preserve the cursor and recover missing events from an archive before resuming. Compare contract snapshots separately. Lag shows seconds since last cursor update.

The stream checks the session before each update and reconnects after about a minute. Disable proxy buffering. API timing covers the shared dispatch handler. Its error ratio counts responses ≥400 over 24 hours. Samples expire after seven days while the worker runs. The last mail result is historical. A database outage can also interrupt this dashboard, so use an independent uptime check before release.

## Yerel yükseltme / Local upgrade

TR · Mevcut veritabanını yedekleyin. Boş test veritabanında geri yüklemeyi deneyin. Eski şemaya aşağıdaki SQL dosyasını yalnız bir kez uygulayın. Yeni kurulumda `npm run db` zaten tüm tabloları hazırlar.

EN · Back up the existing database and test a restore in isolation. Run this additive upgrade once on a schema without the monitoring and feedback tables with DATABASE_URL configured. Skip the SQL step on a fresh full-schema installation.

```sh
npm ci
npx prisma generate
npx prisma db execute --schema prisma/schema.prisma --file prisma/challenges.sql
npm run build
npm run check
```

Keep backups and MAIL_KEY separate. For rollback stop the monitor and restore the previous web version while retaining the added tables. Do not roll back application support for a funded v2 contract.

## CI/CD

GitHub Actions runs web and Rust checks on push and pull requests. The manual main-branch job requires successful checks, a protected demo environment and an HTTPS DEMO_DEPLOY_HOOK configured for the provider. Require reviewer approval and a separate Testnet database. Set APP_ORIGIN to the public HTTPS origin, disable LOCAL_MAIL, configure production secrets outside Git and deploy the worker separately. Confirm the actual revision, health and UI after the hook. Local compilation does not establish a live deployment.
