#!/bin/sh
set -eu
cd "$(dirname "$0")"
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:13000/login >/dev/null
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:14000/api/v1/site-settings >/dev/null
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:19010/minio/health/ready >/dev/null
docker compose exec -T api node --input-type=module <<'JS'
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const env = process.env;
const ai = await fetch(env.AI_SERVICE_URL + '/health', { signal: AbortSignal.timeout(5000) });
assert.equal((await ai.json()).status, 'ok');
const client = new S3Client({
  endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
});
const object = { Bucket: env.S3_BUCKET, Key: 'game-assets/smoke/' + randomUUID() };
await client.send(new PutObjectCommand({ ...object, Body: 'lumikids' }));
try {
  const result = await client.send(new GetObjectCommand(object));
  assert.equal(await result.Body.transformToString(), 'lumikids');
} finally {
  await client.send(new DeleteObjectCommand(object));
  client.destroy();
}
JS
echo 'Stack smoke checks passed'
