// Use the same HTTP configuration as main.ts, restricted to loopback.
import { createRequire } from 'node:module';
import { attachProfile } from '../performance/profile.mjs';
import { AppModule } from '../../apps/api/dist/app.module.js';
import { configureHttp } from '../../apps/api/dist/common/http/configure-http.js';

const requireApi = createRequire(new URL('../../apps/api/package.json', import.meta.url));
const { NestFactory } = requireApi('@nestjs/core');
const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
app.enableShutdownHooks();
configureHttp(app);
if (process.env.C6_PROFILE === '1') attachProfile(app);
await app.listen(Number(process.env.PORT), '127.0.0.1');
