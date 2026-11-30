/** Usage: node dist/scripts/enrich-assets-cli.js <pack> [--dry-run | --apply] */
import { enrichAssets } from './enrich-assets.js';

const [pack = '', ...args] = process.argv.slice(2);
enrichAssets(pack, args).catch(() => {
  console.error('ASSET_ENRICHMENT_FAILED');
  process.exitCode = 1;
});
