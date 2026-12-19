#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
source ./sandbox.sh
api= store= db=
tmp=$(mktemp -d)
trap 'cleanup; rm -rf -- "$tmp"' EXIT
export BACKUP_DIR="$tmp/snapshots" BACKUP_KEY_FILE="$tmp/key"
openssl rand 32 > "$BACKUP_KEY_FILE"
project=lk-fixture-$(openssl rand -hex 6)
sandbox "$project"
export DATABASE_URL="$sandbox_url"
export DRILL_FIXTURE_KEY
DRILL_FIXTURE_KEY=$(openssl rand -base64 32)
docker run --rm --network "container:$db" --memory=512m -e DATABASE_URL \
  "${MIGRATE_IMAGE:-localhost/lumikids-migrate:local}" >/dev/null
docker run --rm -i --network "container:$db" --memory=384m -e DATABASE_URL -e DRILL_FIXTURE_KEY \
  --entrypoint node "${API_IMAGE:-localhost/lumikids-api:local}" --input-type=module <<'JS'
import { PrismaService } from './dist/prisma/prisma.service.js';
const db = new PrismaService({url: process.env.DATABASE_URL}, {key: Buffer.from(process.env.DRILL_FIXTURE_KEY, 'base64')});
try {
  await db.child.createMany({data: ['A','B'].map(name => ({fullName: 'Fixture '+name, dob:'2021-05-01', gender:'FEMALE'}))});
  await db.gameAsset.create({data:{
    name:'Fixture', objectKey:'game-assets/fixture.png', originalFileName:'fixture.png',
    mimeType:'image/png', sizeBytes:15, objectType:'BALL', tags:[], attributes:{},
  }});
} finally { await db.$disconnect(); }
JS
printf 'synthetic asset' | mc_local pipe local/lumikids-game-assets/game-assets/fixture.png >/dev/null
dir=$(./backup.sh "$project")
# A failed export must not publish a half-backup or leave a pending folder.
mc_local rm local/lumikids-game-assets/game-assets/fixture.png >/dev/null
if ./backup.sh "$project" >/dev/null 2>"$tmp/missing.log"; then
  echo 'Published a snapshot with a missing ACTIVE asset' >&2
  exit 1
fi
grep -Fq 'Missing ACTIVE game assets: 1' "$tmp/missing.log"
mc_local rb --force local/lumikids-game-assets >/dev/null
if ./backup.sh "$project" >/dev/null 2>&1; then exit 1; fi
[[ $(find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d | wc -l) == 1 ]]
cleanup
api= store= db=
./drill.sh "$dir" | tee "$tmp/summary"
grep -Fq 'Verified 1 object(s) and 1 active asset reference(s)' "$tmp/summary"
grep -Fq 'Restored child row count: 2' "$tmp/summary"
echo 'Backup and isolated restoration test passed'
