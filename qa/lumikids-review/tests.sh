set -e
test -f .lumikids-isolated-review || { echo "Use qa/lumikids-review/run.sh"; exit 1; }
mkdir -p checks
(cd apps/api; export DATABASE_URL=postgresql://postgres:local_6813@127.0.0.1:55349/lumi_regress_test TEST_DATABASE_URL=postgresql://postgres:local_6813@127.0.0.1:55349/lumi_regress_test
node_modules/.bin/prisma migrate deploy >../../checks/migrate
node_modules/.bin/vitest run --maxWorkers=5 --hookTimeout=30000 >../../checks/unit 2>&1
node_modules/.bin/vitest run --config vitest.config.e2e.ts >../../checks/http 2>&1
node_modules/.bin/vitest run --config vitest.config.integration.ts >../../checks/db 2>&1
node_modules/.bin/tsc --noEmit >../../checks/api-types)
(cd apps/web; node_modules/.bin/tsc --noEmit >../../checks/web-types
node --experimental-default-type=module --experimental-strip-types --test tests/{classrooms,gameplay,presence,game-assets,game-runtime,voice-instruction}.test.mjs >../../checks/web1 2>&1
node --import ./tests/register-tsx.mjs --test --test-concurrency=4 $(ls tests/*.test.mjs|grep -vE '/(classrooms|gameplay|presence|game-assets|game-runtime|voice-instruction)\.test') >../../checks/web2 2>&1)
(cd packages/shared; node_modules/.bin/tsc -p tests/tsconfig.json; node --test tests/*.test.mjs >../../checks/shared 2>&1)
(cd services/ai; ../../../../services/ai/.venv/bin/python -m pytest -q >../../checks/ai 2>&1)
