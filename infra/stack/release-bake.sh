#!/usr/bin/env bash
# Run from the repository root. Export build inputs only, never service environments.
set -euo pipefail
docker compose -f infra/stack/compose.yaml config --format json --no-path-resolution |
  jq -e '
    .services | with_entries(select(.value.build)) |
    if keys != ["ai","api","migrate","web"] then error("Unexpected build targets") else . end |
    {group: {default: {targets: keys}}, target: with_entries(
      .key as $name | .value |= (
        if .build.context != "../.." then error("Unexpected build context") else . end |
        .image as $image | .build |
        {context: ".", dockerfile, args, target, tags: [$image],
         "cache-from": ["type=gha,scope=lumikids-" + $name],
         "cache-to": ["type=gha,scope=lumikids-" + $name + ",mode=max,ignore-error=true"]}
        | with_entries(select(.value != null))
      )
    )}'
