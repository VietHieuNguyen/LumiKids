// Executed inside the API image. Only the application prefix is accessible.
import { S3Client, ListObjectsV2Command, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { json } from 'node:stream/consumers';

const env = process.env;
const { S3_BUCKET: Bucket, S3_ACCESS_KEY: accessKeyId, S3_SECRET_KEY: secretAccessKey } = env;
if (Bucket !== 'lumikids-game-assets' || !accessKeyId || !secretAccessKey) throw Error('Invalid storage configuration');
const client = new S3Client({
  endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});
const hash = data => createHash('sha256').update(data).digest('hex');
const prefix = 'game-assets/';
async function download(Key, IfMatch) {
  const item = await client.send(new GetObjectCommand({ Bucket, Key, IfMatch }));
  if (item.ContentLength > 32 * 1024 * 1024) throw Error('Object exceeds backup memory budget');
  return { type: item.ContentType, data: Buffer.from(await item.Body.transformToByteArray()) };
}

async function backup() {
  const required = new Set(await json(process.stdin));
  let token;
  let count = 0;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }));
    for (const item of page.Contents ?? []) {
      const { type, data } = await download(item.Key, item.ETag);
      const line = JSON.stringify({ key: item.Key, type, sha256: hash(data), body: data.toString('base64') });
      if (!process.stdout.write(line + '\n')) await once(process.stdout, 'drain');
      required.delete(item.Key);
      count++;
    }
    token = page.NextContinuationToken;
  } while (token);
  if (required.size) {
    console.error('Missing ACTIVE game assets:', required.size);
    throw Error('Incomplete asset backup');
  }
  console.log(JSON.stringify({ count }));
}

async function restore() {
  const keys = new Set();
  let complete = false;
  for await (const line of createInterface({ input: process.stdin })) {
    if (complete) throw Error('Unexpected trailing data');
    const record = JSON.parse(line);
    if (record.count === keys.size) {
      complete = true;
      continue;
    }
    const { key: Key, type, sha256 } = record;
    if (!Key.startsWith(prefix) || keys.has(Key)) throw Error('Unexpected object key');
    const Body = Buffer.from(record.body, 'base64');
    if (hash(Body) !== sha256) throw Error('Checksum mismatch');
    await client.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: type, IfNoneMatch: '*' }));
    const check = await download(Key);
    if (hash(check.data) !== sha256 || check.type !== type) throw Error('Restored object differs');
    keys.add(Key);
  }
  if (!complete) throw Error('Missing object count');
  console.log(JSON.stringify([...keys]));
}

try {
  if (process.argv[1] === 'save') await backup();
  else if (process.argv[1] === 'restore') await restore();
  else throw Error('Unknown action');
} catch {
  console.error('MinIO copy or integrity check failed');
  process.exitCode = 1;
} finally {
  client.destroy();
}
