import { writeFileSync } from 'node:fs';
import { demoContents } from '../../apps/web/src/features/game-runtime/demo-content.ts';
writeFileSync('qa/metrics/catalog-fixtures.json', JSON.stringify(demoContents, null, 2) + '\n');
