set -eo pipefail
test -f .lumikids-isolated-review || { echo "Use qa/lumikids-review/run.sh"; exit 1; }
cd apps/api
umask 077
if [ ! -f .env ]; then
sed -e 's/^PORT=.*/PORT=4414/' -e 's|^DATABASE_URL=.*|DATABASE_URL=postgresql://postgres:local_6813@127.0.0.1:55349/lumi_preview_test|' -e 's|http://localhost:3000|http://127.0.0.1:3414|' -e 's/^AUTH_RATE_LIMIT=.*/AUTH_RATE_LIMIT=500/' -e 's/^EMAIL_HOST=.*/EMAIL_HOST=127.0.0.1/' -e "s|^JWT_ACCESS_SECRET=.*|JWT_ACCESS_SECRET=$(openssl rand -hex 32)|" -e "s|^CHILD_DATA_KEY=.*|CHILD_DATA_KEY=$(openssl rand -base64 32)|" -e '/^CHILD_LOGIN_CODE_SECRET=/d' -e 's/^S3_ACCESS_KEY=.*/S3_ACCESS_KEY=localtest/' -e 's/^S3_SECRET_KEY=.*/S3_SECRET_KEY=localtestsecret/' .env.example >.env
fi
node_modules/.bin/prisma generate
node_modules/.bin/prisma migrate deploy
for pkg in shared ai-client; do (cd ../../packages/$pkg; node_modules/.bin/tsc); done
node_modules/.bin/tsc -p tsconfig.build.json
