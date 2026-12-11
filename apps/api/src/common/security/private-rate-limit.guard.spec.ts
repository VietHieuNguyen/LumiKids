import { Reflector } from '@nestjs/core';
import { getStorageToken, Throttle, ThrottlerStorageService } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { PrivateRateLimitGuard } from './private-rate-limit.guard.js';
import { Public } from '../../modules/auth/decorators/auth.decorators.js';

class PrivateController { read() {} }
class PublicController { @Public() read() {} }
class HighVolumeAssetController { @Throttle({ private: { limit: 600, ttl: 60_000 } }) read() {} }
describe('private route rate limits', () => {
  let storage: ThrottlerStorageService;
  beforeEach(() => { storage = new ThrottlerStorageService(); });
  afterEach(() => storage.onApplicationShutdown());
  const context = (controller = PrivateController, userId = 'user-1') => ({
    getType: () => 'http', getClass: () => controller, getHandler: () => controller.prototype.read,
    switchToHttp: () => ({ getRequest: () => ({ ip: '127.0.0.1', headers: {}, principal: { userId } }), getResponse: () => ({ header: vi.fn(), setHeader: vi.fn() }) }),
  });
  it('limits each authenticated account per route and isolates another account', async () => {
    const guard = new PrivateRateLimitGuard(storage, new Reflector()); await guard.onModuleInit();
    for (let i = 0; i < 120; i++) expect(await guard.canActivate(context() as never)).toBe(true);
    await expect(guard.canActivate(context() as never)).rejects.toMatchObject({ status: 429 });
    expect(await guard.canActivate(context(PrivateController, 'user-2') as never)).toBe(true);
  });
  it('leaves public route throttling to their own specific policy', async () => {
    const guard = new PrivateRateLimitGuard(storage, new Reflector()); await guard.onModuleInit();
    for (let i = 0; i < 125; i++) expect(await guard.canActivate(context(PublicController) as never)).toBe(true);
  });
  it('honors per-route private throttle overrides for high-volume read-url endpoints', async () => {
    const guard = new PrivateRateLimitGuard(storage, new Reflector()); await guard.onModuleInit();
    for (let i = 0; i < 150; i++) expect(await guard.canActivate(context(HighVolumeAssetController) as never)).toBe(true);
  });
  it('uses the correct storage and Reflector when Nest instantiates the inherited guard', async () => {
    const module = await Test.createTestingModule({ providers: [PrivateRateLimitGuard, Reflector, { provide: getStorageToken(), useValue: storage }] }).compile();
    try {
      await module.init();
      await expect(module.get(PrivateRateLimitGuard).canActivate(context() as never)).resolves.toBe(true);
    } finally { await module.close(); }
  });
});
