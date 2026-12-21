#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for day in {01..09}; do
  dir="$tmp/202612${day}T191500Z-12345678"
  mkdir "$dir"
  echo db > "$dir/database.gcm"
  echo assets > "$dir/assets.gcm"
done
mkdir "$tmp/.pending-work" "$tmp/20261210T191500Z-12345678"
ln -s "$dir" "$tmp/20261211T191500Z-12345678"
python3 retain.py "$tmp" 7
test ! -e "$tmp/20261202T191500Z-12345678"
test -d "$tmp/20261203T191500Z-12345678"
test -d "$tmp/.pending-work"
test -L "$tmp/20261211T191500Z-12345678"
test "$(find "$tmp" -name database.gcm | wc -l)" -eq 7
if python3 retain.py "$tmp" 0; then exit 1; fi
echo "Retention checks passed"
