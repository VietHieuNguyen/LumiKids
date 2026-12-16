#!/bin/sh
set -eu
cd "$(dirname "$0")"
./init.sh
docker compose config --quiet
case "${1:-}" in
  --no-build) ;;
  '')
    # On Fedora docker may be the Podman CLI with an external Compose provider.
    if docker version | grep -qi podman; then
      url=$(docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["web"]["build"]["args"]["NEXT_PUBLIC_API_URL"])')
      for target in migrate api web; do
        docker build --layers --target "$target" -t "localhost/lumikids-$target:local" \
          --build-arg "NEXT_PUBLIC_API_URL=$url" -f node.Dockerfile ../..
      done
      docker build -t localhost/lumikids-ai:local -f ai.Dockerfile ../..
    else
      docker compose build
    fi
    ;;
  *) echo 'Usage: up.sh [--no-build]' >&2; exit 2 ;;
esac
docker compose up --no-build --wait --wait-timeout 180
./smoke.sh
echo 'LumiKids http://127.0.0.1:13000/login'
