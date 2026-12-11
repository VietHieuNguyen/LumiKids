/**
 * Replaces the picture of exactly the assets listed in infra/asset-packs/<pack>/images.json, after
 * checking their objectType and ACTIVE status. The asset id, name, tags and attributes stay, so saved
 * games keep working and show the new picture. Each previous picture and its file metadata are saved
 * under tmp/ (gitignored) before anything is written. Repeatable: an already replaced picture is
 * reported UNCHANGED. Prints object types only.
 * Usage: node dist/scripts/replace-asset-images.js <pack> [--dry-run | --apply]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { z } from 'zod';
import { apiEnvFiles } from '../common/config/env-files.js';
import { PrismaClient } from '../generated/prisma/client.js';

const repoRoot = new URL('../../../../', import.meta.url);
const manifestSchema = z.strictObject({
  images: z
    .array(
      z.strictObject({
        id: z.uuid(),
        objectType: z.string().min(1),
        file: z.string().regex(/^[a-z0-9-]+\.(png|jpg|webp)$/),
        mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
      }),
    )
    .min(1),
});

async function main([pack = '', flag, ...rest]: string[]): Promise<void> {
  if (
    !/^[a-z0-9-]+$/.test(pack) ||
    rest.length ||
    (flag && flag !== '--dry-run' && flag !== '--apply')
  )
    throw new Error('Usage: replace-asset-images <pack> [--dry-run | --apply]');
  const apply = flag === '--apply';
  config({ path: apiEnvFiles(), quiet: true });
  const env = process.env;
  if (!env.DATABASE_URL || !env.S3_ENDPOINT || !env.S3_BUCKET)
    throw new Error('DATABASE_URL and S3 settings are required.');
  const Bucket = env.S3_BUCKET;
  const packUrl = new URL(`infra/asset-packs/${pack}/`, repoRoot);
  const manifest = manifestSchema.parse(
    JSON.parse(readFileSync(new URL('images.json', packUrl), 'utf8')),
  );
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  const s3 = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || 'us-east-1',
    forcePathStyle: env.S3_FORCE_PATH_STYLE !== 'false',
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY ?? '',
      secretAccessKey: env.S3_SECRET_KEY ?? '',
    },
  });
  const backup = new URL(
    `tmp/${pack}-before-${new Date().toISOString().replace(/[:.]/g, '-')}/`,
    repoRoot,
  );
  const report: Record<string, unknown>[] = [];
  try {
    for (const entry of manifest.images) {
      const next = readFileSync(new URL(entry.file, packUrl));
      const asset = await prisma.gameAsset.findUnique({
        where: { id: entry.id },
        select: {
          objectType: true,
          status: true,
          objectKey: true,
          mimeType: true,
          sizeBytes: true,
          originalFileName: true,
        },
      });
      const line = { objectType: entry.objectType, bytes: next.length };
      if (
        !asset ||
        asset.objectType !== entry.objectType ||
        asset.status !== 'ACTIVE'
      ) {
        report.push({ ...line, action: 'SKIP' });
        continue;
      }
      // An unreadable previous picture stops the run: it could not be restored.
      const object = await s3.send(
        new GetObjectCommand({ Bucket, Key: asset.objectKey }),
      );
      const previous = Buffer.from(
        (await object.Body?.transformToByteArray()) ?? [],
      );
      if (!previous.length) throw new Error('Previous picture is empty.');
      if (previous.equals(next) && asset.mimeType === entry.mimeType) {
        report.push({ ...line, action: 'UNCHANGED' });
        continue;
      }
      report.push({
        ...line,
        action: 'REPLACE',
        previousBytes: previous.length,
      });
      if (!apply) continue;
      mkdirSync(backup, { recursive: true });
      writeFileSync(new URL(`${entry.id}.bin`, backup), previous);
      writeFileSync(
        new URL(`${entry.id}.json`, backup),
        JSON.stringify({ id: entry.id, ...asset }, null, 2),
      );
      await s3.send(
        new PutObjectCommand({
          Bucket,
          Key: asset.objectKey,
          Body: next,
          ContentType: entry.mimeType,
        }),
      );
      await prisma.gameAsset.update({
        where: { id: entry.id },
        data: {
          mimeType: entry.mimeType,
          sizeBytes: next.length,
          originalFileName: entry.file,
        },
      });
    }
    console.log(
      JSON.stringify({ mode: apply ? 'apply' : 'dry-run', report }, null, 2),
    );
  } finally {
    await prisma.$disconnect();
    s3.destroy();
  }
}

main(process.argv.slice(2)).catch((error: unknown) => {
  // Connection errors can carry addresses or credentials: print the kind only.
  console.error(
    'ASSET_IMAGE_REPLACE_FAILED',
    error instanceof Error ? error.name : '',
  );
  process.exitCode = 1;
});
