#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
if [[ ! -e .env ]]; then
 postgres_password=$(openssl rand -hex 24)
 sed -e "s/^LOCAL_UID=.*/LOCAL_UID=$(id -u)/" -e "s/^LOCAL_GID=.*/LOCAL_GID=$(id -g)/" -e "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$postgres_password/" -e "s|^# DATABASE_URL=.*|DATABASE_URL=postgresql://hayra:$postgres_password@127.0.0.1:55432/hayra|" .env.example > .env
fi
if ! grep -q '^MAIL_KEY=.' .env; then
 printf '\nMAIL_KEY=%s\n' "$(openssl rand -hex 32)" >> .env
fi
docker compose version >/dev/null || { echo 'Docker Compose v2 gerekli.'; exit 1; }
docker info >/dev/null || { echo "Ubuntu için Docker bağlantısını etkinleştirin."; exit 1; }
docker compose up -d --wait postgres
if docker compose ps --status running --services | grep -qx web; then docker compose stop web; fi
docker compose run --rm --no-deps web bash -ec '
 if test -f package-lock.json; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
 npm run db
 npm test
 if [[ "${LIVE_TESTNET:-0}" == 1 ]]; then node setup-account.mjs; fi
'
docker compose run --rm --no-deps web bash -ec 'npm run build && npm run check'
docker compose up -d web
for i in {1..60}; do
 if docker compose exec -T web node -e "fetch('http://127.0.0.1:'+process.env.PORT).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
 docker compose exec -T web node -e "console.log('HAYRA hazır → '+process.env.APP_ORIGIN)"
 bash test-local.sh
 exit 0
 fi
 sleep 2
done
docker compose logs --tail=30 web
exit 1
