import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PasswordRecoveryRepository } from '../src/modules/auth/password-recovery.repository.js';
import { AuthSessionsRepository } from '../src/modules/auth/auth-sessions.repository.js';
import { newRefreshToken } from '../src/modules/auth/refresh-token.js';

const testUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!testUrl)('guardian recovery with explicit local test PostgreSQL', () => {
  let db: PrismaService; let repository: PasswordRecoveryRepository; let sessions: AuthSessionsRepository; let userId: string;
  beforeAll(async () => {
    const target = new URL(testUrl!);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || !decodeURIComponent(target.pathname).endsWith('_test')) throw new Error('A dedicated local _test database is required.');
    db = new PrismaService({ url: testUrl! }, { key: Buffer.alloc(32, 7) });
    await db.onModuleInit(); repository = new PasswordRecoveryRepository(db); sessions = new AuthSessionsRepository(db);
  });
  beforeEach(async () => {
    userId = randomUUID();
    await db.user.create({ data: { userId, email: `${userId}@example.test`, fullName: 'Recovery fixture', phone: '', address: '', status: 'ACTIVE', passwordHash: 'old-hash', guardianProfile: { create: { relationship: 'FATHER' } } } });
  });
  afterEach(async () => { await db.user.deleteMany({ where: { userId } }); });
  afterAll(async () => { await db?.onModuleDestroy(); });

  it('atomically allows only one concurrent code issuance during the cooldown', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    const results = await Promise.all([repository.issue(userId, 'a'.repeat(64), expiresAt), repository.issue(userId, 'b'.repeat(64), expiresAt)]);
    expect(results.sort()).toEqual([false, true]);
  });
  it('consumes a code once, rejects stale-password login and revokes access and refresh families', async () => {
    const refresh = newRefreshToken();
    const session = await sessions.create(userId, refresh, new Date(Date.now() + 60_000), 'old-hash');
    const digest = 'a'.repeat(64);
    await repository.issue(userId, digest, new Date(Date.now() + 60_000));
    const results = await Promise.all([repository.consume(userId, digest, 'new-hash'), repository.consume(userId, digest, 'new-hash')]);
    expect(results.sort()).toEqual([false, true]);
    expect(await sessions.isActive(session.sessionId, userId)).toBe(false);
    expect(await sessions.rotate(refresh.tokenId, refresh.value, newRefreshToken())).toBe('invalid');
    await expect(sessions.create(userId, newRefreshToken(), new Date(Date.now() + 60_000), 'old-hash')).rejects.toThrow();
    const fresh = await sessions.create(userId, newRefreshToken(), new Date(Date.now() + 60_000), 'new-hash');
    expect(await sessions.isActive(fresh.sessionId, userId)).toBe(true);
  });
  it('derives the usage day from the stored instant across Vietnam midnight', async () => {
    const requestId = randomUUID();
    try {
      await db.aiTokenUsage.create({ data: { userId, requestId, attempt: 1, gameType: 'COUNTING', model: 'fixture', status: 'OK', createdAt: new Date('2026-12-04T17:00:00Z'), usageDay: new Date('2026-12-04') } });
      const row = await db.aiTokenUsage.findUniqueOrThrow({ where: { requestId_attempt: { requestId, attempt: 1 } } });
      expect(row.usageDay.toISOString().slice(0, 10)).toBe('2026-12-05');
    } finally { await db.aiTokenUsage.deleteMany({ where: { requestId } }); }
  });
});
