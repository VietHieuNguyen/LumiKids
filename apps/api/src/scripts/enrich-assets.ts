/**
 * Adds the metadata of an asset pack (infra/asset-packs/<pack>/metadata.json) to exactly the asset
 * ids it lists, after checking their objectType and ACTIVE status. visualBounds is read from each
 * picture's alpha channel. Repeatable: an enriched asset is reported UNCHANGED. The previous tags and
 * attributes of every updated asset are saved under tmp/ (gitignored). Prints object types only.
 * Usage: node dist/scripts/enrich-assets-cli.js <pack> [--dry-run | --apply]
 *   e.g. measurement-01 (Chỉ số 44), shapes-01 (Chỉ số 45), daily-routine-01 (Chỉ số 48)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { apiEnvFiles } from '../common/config/env-files.js';
import { pngVisualBounds } from '../common/image/png-bounds.js';
import { PrismaClient } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  planAssetEnrichment,
  type EnrichmentEntry,
  type JsonObject,
} from './asset-enrichment.js';

const repoRoot = new URL('../../../../', import.meta.url);

interface Manifest {
  assets: EnrichmentEntry[];
  common: JsonObject;
}

async function readPicture(
  s3: S3Client,
  bucket: string,
  key: string,
): Promise<Buffer | null> {
  try {
    const object = await s3.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    const bytes = await object.Body?.transformToByteArray();
    return bytes ? Buffer.from(bytes) : null;
  } catch {
    return null;
  }
}

export async function enrichAssets(pack: string, args: string[]): Promise<void> {
  const [flag] = args;
  if (
    !/^[a-z0-9-]+$/.test(pack) ||
    args.length > 1 ||
    (flag && flag !== '--dry-run' && flag !== '--apply')
  ) {
    console.error('Usage: enrich-assets <pack> [--dry-run | --apply]');
    process.exitCode = 1;
    return;
  }
  const manifestUrl = new URL(`infra/asset-packs/${pack}/metadata.json`, repoRoot);
  const apply = flag === '--apply';
  config({ path: apiEnvFiles(), quiet: true });
  const env = process.env;
  if (!env.DATABASE_URL || !env.S3_ENDPOINT || !env.S3_BUCKET)
    throw new Error('DATABASE_URL and S3 settings are required.');
  const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8')) as Manifest;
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
  const report: Record<string, unknown>[] = [];
  const journal: unknown[] = [];
  try {
    for (const entry of manifest.assets) {
      const asset = await prisma.gameAsset.findUnique({
        where: { id: entry.id },
        select: {
          id: true,
          objectType: true,
          name: true,
          status: true,
          tags: true,
          attributes: true,
          objectKey: true,
          mimeType: true,
        },
      });
      const picture =
        asset?.mimeType === 'image/png'
          ? await readPicture(s3, env.S3_BUCKET, asset.objectKey)
          : null;
      const bounds = picture ? pngVisualBounds(picture) : null;
      const plan = planAssetEnrichment(
        asset,
        entry,
        manifest.common,
        bounds ? { ...bounds } : null,
      );
      report.push({
        objectType: entry.objectType,
        action: plan.action,
        ...(plan.action === 'SKIP' ? { reason: plan.reason } : {}),
        ...(plan.action === 'UPDATE'
          ? {
              addedTags: plan.addedTags.length,
              changedKeys: plan.changedKeys,
            }
          : {}),
        visualBounds: bounds ? 'read' : 'unavailable',
      });
      if (!apply || plan.action !== 'UPDATE' || !asset) continue;
      journal.push({
        id: asset.id,
        tags: asset.tags,
        attributes: asset.attributes,
      });
      await prisma.gameAsset.update({
        where: { id: asset.id },
        data: {
          tags: plan.tags,
          attributes: plan.attributes as Prisma.InputJsonObject,
        },
      });
    }
    if (journal.length) {
      const dir = new URL('tmp/', repoRoot);
      mkdirSync(dir, { recursive: true });
      const file = new URL(
        `${pack}-assets-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
        dir,
      );
      writeFileSync(file, JSON.stringify(journal, null, 2));
    }
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', report }, null, 2));
  } finally {
    await prisma.$disconnect();
    s3.destroy();
  }
}
