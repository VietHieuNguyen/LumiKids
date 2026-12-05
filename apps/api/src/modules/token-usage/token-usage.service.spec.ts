import { Reflector } from '@nestjs/core';
import { TokenUsageService } from './token-usage.service.js';
import { TokenUsageController } from './token-usage.controller.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';
import { tokenUsageQuerySchema } from '@lumikids/shared';
import {
  REQUIRED_PERMISSIONS,
  REQUIRED_ROLES,
} from '../auth/decorators/auth.decorators.js';

const query = tokenUsageQuerySchema.parse({
  from: '2026-11-01',
  to: '2026-11-20',
});
describe('token usage access and accounting', () => {
  function setup() {
    const db = {
      user: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            {
              userId: adminFixture.userId,
              fullName: 'Teacher',
              email: 'teacher@test.local',
            },
          ]),
      },
      aiTokenUsage: {
        groupBy: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi
        .fn()
        .mockResolvedValue([
          [
            {
              userId: adminFixture.userId,
              _count: { _all: 3, totalTokens: 2 },
              _sum: {
                inputTokens: 100,
                outputTokens: 20,
                thoughtTokens: 5,
                cachedTokens: 10,
                totalTokens: 125,
              },
            },
          ],
          [],
          3,
          [{ durationMs: 1200, status: 'OK' }],
        ]),
    };
    return {
      db,
      service: new TokenUsageService(db as unknown as PrismaService),
    };
  }
  it('ignores supplied foreign userId for own reports and uses Vietnam day boundaries', async () => {
    const { db, service } = setup();
    const teacher = {
      ...adminFixture,
      roles: ['ROLE_TEACHER' as const],
      permissions: ['READ_OWN_ACCOUNT' as const],
    };
    const result = await service.report(
      teacher,
      { ...query, userId: '00000000-0000-4000-8000-000000000099' },
      false,
    );
    expect(db.user.findMany.mock.calls[0][0].where.userId).toBe(teacher.userId);
    const where = db.aiTokenUsage.groupBy.mock.calls[0][0].where;
    expect(where.createdAt.gte.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(where.createdAt.lt.toISOString()).toBe('2026-11-20T17:00:00.000Z');
    expect(result.totals).toMatchObject({
      calls: 3,
      unknownCalls: 1,
      totalTokens: 125,
      cachedTokens: 10,
    });
  });
  it('rejects teacher cross-account reports before querying the database', async () => {
    const { db, service } = setup();
    await expect(
      service.report(
        {
          ...adminFixture,
          roles: ['ROLE_TEACHER'],
          permissions: ['MANAGE_USERS'],
        },
        query,
        true,
      ),
    ).rejects.toThrow();
    expect(db.user.findMany).not.toHaveBeenCalled();
  });
  it('keeps unknown provider usage null, rather than fabricating zero tokens', async () => {
    const { db, service } = setup();
    await service.record(
      adminFixture.userId,
      { requestId: 'fixture', attempt: 2, gameType: 'COUNTING' } as never,
      'AI_TIMEOUT',
    );
    expect(db.aiTokenUsage.create.mock.calls[0][0].data).toMatchObject({
      totalTokens: null,
      inputTokens: null,
      attempt: 2,
      userId: adminFixture.userId,
    });
  });
  it('records the same instant for the calendar day and history timestamp', async () => {
    const { db, service } = setup();
    await service.record(adminFixture.userId, { requestId: 'fixture', attempt: 1, gameType: 'COUNTING' } as never, 'OK');
    const row = db.aiTokenUsage.create.mock.calls[0][0].data;
    expect(row.createdAt).toBeInstanceOf(Date);
    const vnDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(row.createdAt);
    expect(row.usageDay.toISOString().slice(0, 10)).toBe(vnDay);
  });
  it('protects the admin endpoint with role and permission guards', () => {
    const reflector = new Reflector();
    expect(
      reflector.get(REQUIRED_ROLES, TokenUsageController.prototype.teachers),
    ).toEqual(['ROLE_ADMIN']);
    expect(
      reflector.get(
        REQUIRED_PERMISSIONS,
        TokenUsageController.prototype.teachers,
      ),
    ).toEqual(['MANAGE_USERS']);
  });
  it('rejects invalid dates, unknown filters and unbounded report ranges', () => {
    for (const input of [
      { ...query, to: '2026-02-30' },
      { ...query, from: '2025-01-01' },
      { ...query, to: '2026-10-01' },
      { ...query, fake: true },
    ])
      expect(tokenUsageQuerySchema.safeParse(input).success).toBe(false);
  });

  it('applies the model filter to every report query, independently of pagination', async () => {
    const { db, service } = setup();
    const filtered = tokenUsageQuerySchema.parse({ ...query, model: 'gemini-3.5-flash-lite', pageSize: 10 });
    await service.report(adminFixture, filtered, false);
    expect(db.aiTokenUsage.groupBy.mock.calls[0][0].where.model).toBe('gemini-3.5-flash-lite');
    expect(db.aiTokenUsage.groupBy.mock.calls[1][0]).toMatchObject({ by: ['model', 'usageDay', 'status'], where: { model: 'gemini-3.5-flash-lite' } });
    expect(db.aiTokenUsage.findMany.mock.calls[0][0].where.model).toBe('gemini-3.5-flash-lite');
  });

  it('supports configurable pageSize for token usage history pagination', async () => {
    const { db, service } = setup();
    const parsedDefault = tokenUsageQuerySchema.parse({
      from: '2026-11-01',
      to: '2026-11-20',
    });
    expect(parsedDefault.pageSize).toBe(25);
    expect(
      tokenUsageQuerySchema.safeParse({
        from: '2026-11-01',
        to: '2026-11-20',
        pageSize: 101,
      }).success,
    ).toBe(false);

    const parsed = tokenUsageQuerySchema.parse({
      from: '2026-11-01',
      to: '2026-11-20',
      page: 2,
      pageSize: 10,
    });
    db.$transaction.mockResolvedValueOnce([[], [], 23, []]);
    const report = await service.report(
      { ...adminFixture, roles: ['ROLE_ADMIN'], permissions: ['MANAGE_USERS'] },
      parsed,
      true,
    );
    expect(db.aiTokenUsage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(report.pagination).toEqual({
      page: 2,
      pageSize: 10,
      total: 23,
      totalPages: 3,
    });
  });
});

describe('latencyOf (NFR-2)', () => {
  it('reports nearest-rank p50/p95, timeouts and calls over the 30 s budget', async () => {
    const { latencyOf } = await import('./token-usage.service.js');
    const rows = Array.from({ length: 20 }, (_, i) => ({
      durationMs: (i + 1) * 2000,
      status: i === 19 ? 'AI_TIMEOUT' : 'OK',
    }));
    rows.push({ durationMs: null as unknown as number, status: 'OK' });
    expect(latencyOf(rows)).toEqual({
      measuredCalls: 20,
      p50Ms: 20000,
      p95Ms: 38000,
      maxMs: 40000,
      timeoutCalls: 1,
      overBudgetCalls: 5,
    });
    expect(latencyOf([])).toMatchObject({ p50Ms: null, p95Ms: null, measuredCalls: 0 });
  });
});
