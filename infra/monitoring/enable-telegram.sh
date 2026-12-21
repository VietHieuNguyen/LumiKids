#!/usr/bin/env bash
# Install for the already verified private chat, retaining the previous local route.
set -euo pipefail
cd /opt/lumikids/infra/monitoring
umask 077
config="$HOME/.config/lumikids"
owner=$(cat "$config/telegram.owner")
[[ "$owner" =~ ^[1-9][0-9]{0,15}$ ]]
test -s "$config/telegram.token"
container=lumikids-monitoring-alertmanager-1
file=alerts/alertmanager.yml
work=$(mktemp -d)
trap 'rm -f "$work/next"; rmdir "$work"' EXIT
sed "s/OWNER_ID/$owner/" alerts/telegram.yml.in > "$work/next"
if ! cmp -s "$work/next" "$file"; then
  grep -qx '  receiver: local' "$file"
  test ! -e "$config/alertmanager.before-telegram.yml"
  cp "$file" "$config/alertmanager.before-telegram.yml"
fi
docker exec -i "$container" sh -ec 'umask 077; cat > /alertmanager/.telegram-token.tmp; mv /alertmanager/.telegram-token.tmp /alertmanager/.telegram-token' < "$config/telegram.token"
docker exec -i "$container" sh -ec 'umask 077; cat > /alertmanager/.check.yml; amtool check-config /alertmanager/.check.yml; rm /alertmanager/.check.yml' < "$work/next"
install -m 644 "$work/next" "$file.new"
mv "$file.new" "$file"
if ! curl -fsS --max-time 10 -X POST http://127.0.0.1:19093/-/reload; then
  install -m 644 "$config/alertmanager.before-telegram.yml" "$file"
  curl -fsS --max-time 10 -X POST http://127.0.0.1:19093/-/reload
  exit 1
fi
test "$(id -u)" = 1000
install -m 644 lumikids-telegram.{service,timer} "$HOME/.config/systemd/user/"
systemctl --user daemon-reload
systemctl --user start lumikids-telegram.service
systemctl --user enable --now lumikids-telegram.timer
docker compose -p lumikids-telegram -f compose.telegram.yaml up -d --force-recreate
