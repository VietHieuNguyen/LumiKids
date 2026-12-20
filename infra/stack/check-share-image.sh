#!/bin/sh
# Check the HTML seen by link crawlers, before publishing the image.
set -eu
origin=${1:?Expected public site origin}
web=${2:-http://127.0.0.1:13000}
html=$(curl -fsS --max-time 15 "$web/")
for tag in 'property="og:image"' 'name="twitter:image"'; do
  if ! printf '%s\n' "$html" | grep -F "<meta $tag content=\"$origin/og/landing.jpg\"" >/dev/null; then
    echo "Missing $tag for $origin/og/landing.jpg" >&2
    exit 1
  fi
done
type=$(curl -fsS --max-time 10 -o /dev/null -w '%{content_type}' "$web/og/landing.jpg")
case "$type" in
  image/jpeg*) echo 'Share image and metadata OK' ;;
  *) echo "Expected JPEG, got $type" >&2; exit 1 ;;
esac
