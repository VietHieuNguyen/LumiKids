#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export BACKUP_KEY_FILE="$tmp/key"
openssl rand 32 > "$BACKUP_KEY_FILE"
mkdir "$tmp/.pending-one"
openssl rand 250000 > "$tmp/plain"
node seal.mjs seal "$tmp/.pending-one/db" < "$tmp/plain"
mv "$tmp/.pending-one" "$tmp/one"
node seal.mjs open "$tmp/one/db" | cmp - "$tmp/plain"
reject() {
  if node seal.mjs open "$1" > "$tmp/out" 2>/dev/null; then exit 1; fi
  test ! -s "$tmp/out"
}
cp "$tmp/one/db" "$tmp/one/objects"
reject "$tmp/one/objects"
mkdir "$tmp/two"
cp "$tmp/one/db" "$tmp/two/db"
reject "$tmp/two/db"
openssl rand 32 > "$tmp/other"
BACKUP_KEY_FILE="$tmp/other" reject "$tmp/one/db"
printf x >> "$tmp/one/db"
reject "$tmp/one/db"
echo 'Encrypted round trip, wrong key, wrong file, mixed snapshots and tamper checks passed'
