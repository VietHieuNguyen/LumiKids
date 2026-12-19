# Shared by the recovery drill and its synthetic fixture only.
# All containers are new, unexposed, without host mounts or access to source services.
sandbox() {
  local project=$1 image
  image=$(awk '/image: &minio/{print $3}' ../stack/compose.yaml)
  [[ $image == cgr.dev/chainguard/minio@sha256:* ]]
  local -a labels=(--label "com.docker.compose.project=$project")
  local POSTGRES_PASSWORD MINIO_ROOT_PASSWORD S3_SECRET_KEY
  POSTGRES_PASSWORD=$(openssl rand -hex 20)
  MINIO_ROOT_PASSWORD=$(openssl rand -hex 20)
  S3_SECRET_KEY=$MINIO_ROOT_PASSWORD
  export POSTGRES_PASSWORD MINIO_ROOT_PASSWORD S3_SECRET_KEY
  db=$(docker run --rm -d --network none --memory=512m "${labels[@]}" \
    --label com.docker.compose.service=postgres -e POSTGRES_PASSWORD \
    -e POSTGRES_USER=lumikids -e POSTGRES_DB=lumikids docker.io/library/postgres:16)
  store=$(docker run --rm -d --network none --memory=768m "${labels[@]}" \
    --label com.docker.compose.service=minio -e MINIO_ROOT_USER=drilluser -e MINIO_ROOT_PASSWORD \
    "$image" server /data)
  api=$(docker run --rm -d --network "container:$store" --memory=384m "${labels[@]}" \
    --label com.docker.compose.service=api -e S3_ACCESS_KEY=drilluser -e S3_SECRET_KEY \
    -e S3_REGION=us-east-1 -e S3_BUCKET=lumikids-game-assets -e S3_ENDPOINT=http://127.0.0.1:9000 \
    --entrypoint node "${API_IMAGE:-localhost/lumikids-api:local}" -e 'process.on("SIGTERM",()=>process.exit());setInterval(()=>{},60000)')
  for _ in {1..45}; do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U lumikids >/dev/null 2>&1 &&
       mc_local ready local >/dev/null 2>&1; then break; fi
    sleep 1
  done
  sandbox_url="postgresql://lumikids:$POSTGRES_PASSWORD@127.0.0.1:5432/lumikids"
  sql 'CREATE ROLE lumiapp' >/dev/null
  mc_local mb local/lumikids-game-assets >/dev/null
}
mc_local() {
  docker exec -i "$store" sh -ec 'export MC_HOST_local=http://$MINIO_ROOT_USER:$MINIO_ROOT_PASSWORD@127.0.0.1:9000; exec mc "$@"' sh "$@"
}
sql() {
  docker exec "$db" psql -X -U lumikids -d lumikids -v ON_ERROR_STOP=1 -Atc "$1"
}
cleanup() {
  local id
  for id in "${api:-}" "${store:-}" "${db:-}"; do
    if [[ $id =~ ^[a-f0-9]{64}$ ]]; then docker rm -fv "$id" >/dev/null || echo 'Sandbox cleanup failed' >&2; fi
  done
}
