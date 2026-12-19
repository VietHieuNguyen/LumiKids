#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
dir=${1:?Expected absolute snapshot directory}
[[ $dir == /* && ${dir##*/} =~ ^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{8}$ ]]
source ./sandbox.sh
api= store= db=
trap cleanup EXIT
sandbox "lk-restore-$(openssl rand -hex 6)"
node seal.mjs open "$dir/database.gcm" |
  docker exec -i "$db" pg_restore --exit-on-error --single-transaction --no-owner -U lumikids -d lumikids
# Feed only authenticated bytes into the disposable API helper.
node seal.mjs open "$dir/assets.gcm" |
  docker exec -i "$api" node --input-type=module -e "$(cat assets.mjs)" restore |
  python3 -c '
import json, subprocess, sys
keys=set(json.load(sys.stdin))
query="""SELECT coalesce(json_agg("objectKey"), $q$[]$q$::json) FROM "GameAsset" WHERE status = $q$ACTIVE$q$"""
rows=json.loads(subprocess.check_output(["docker","exec",sys.argv[1],"psql","-X","-U","lumikids","-d","lumikids","-Atc",query]))
missing=set(rows)-keys
if missing: raise SystemExit(f"Missing {len(missing)} active assets")
print(f"Verified {len(keys)} object(s) and {len(rows)} active asset reference(s)")' "$db"
sql 'SELECT count(*) FROM "Child"' | awk '{print "Restored child row count:", $1}'
if [[ -n ${DRILL_FIXTURE_KEY:-} ]]; then
  DATABASE_URL="$sandbox_url" docker run --rm -i --network "container:$db" --memory=384m \
    -e DATABASE_URL -e DRILL_FIXTURE_KEY --entrypoint node "${API_IMAGE:-localhost/lumikids-api:local}" --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { PrismaService } from './dist/prisma/prisma.service.js';
const db = new PrismaService({url:process.env.DATABASE_URL},{key:Buffer.from(process.env.DRILL_FIXTURE_KEY,'base64')});
try {
  const rows = await db.child.findMany({select:{fullName:true,dob:true}});
  assert.deepEqual(rows.map(r => r.fullName).sort(), ['Fixture A','Fixture B']);
  assert.ok(rows.every(r => r.dob === '2021-05-01'));
  console.log('Restored synthetic child fields verified through Prisma');
} finally { await db.$disconnect(); }
JS
fi
echo "Restore smoke passed in ${SECONDS}s (disposable targets)"
