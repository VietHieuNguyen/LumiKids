/**
 * Measurement pack (Chỉ số 44). Same as `enrich-assets.js measurement-01`.
 * Usage: node dist/scripts/enrich-measurement-assets.js [--dry-run | --apply]
 */
import { enrichAssets } from './enrich-assets.js';

enrichAssets('measurement-01', process.argv.slice(2)).catch(() => {
  console.error('ASSET_ENRICHMENT_FAILED');
  process.exitCode = 1;
});
