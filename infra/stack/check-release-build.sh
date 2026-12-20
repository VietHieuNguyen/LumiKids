#!/usr/bin/env bash
# Verify the release definition without uploading images or populating the cache.
set -euo pipefail
cd "$(dirname "$0")/../.."
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const load = name => JSON.parse(readFileSync(name, 'utf8'));
const cli = load('packages/migrate/package.json').dependencies;
const api = load('apps/api/package.json').devDependencies;
for (const dep of ['prisma', 'dotenv']) assert.equal(cli[dep], api[dep], dep);
JS
export NEXT_PUBLIC_SITE_URL=https://example.org NEXT_PUBLIC_API_URL=https://example.org
infra/stack/release-bake.sh | docker buildx bake --print -f - |
  jq -e '
    (.group.default.targets | sort) == ["ai","api","migrate","web"] and
    .target.web.args.NEXT_PUBLIC_SITE_URL == "https://example.org" and
    .target.web.args.NEXT_PUBLIC_API_URL == "https://example.org" and
    (.target | to_entries | all(
      .key as $name |
      .value.tags == ["localhost/lumikids-" + $name + ":local"] and
      .value."cache-from"[0].scope == ("lumikids-" + $name) and
      .value."cache-to"[0].scope == ("lumikids-" + $name)
    ))' >/dev/null
