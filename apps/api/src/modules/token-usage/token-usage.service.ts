import {
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { TokenUsage, AiGenerationRequest } from '@lumikids/ai-client';

/** What one AI call is recorded under (BR-07): a game request or an assessment draft. */
export interface AiUsageKey {
  requestId: string;
  attempt: number;
  gameType: string; promptVersion?:string;
}
import { aiHistoryStatusText } from '@lumikids/shared';
import type { AiHistoryQuery, TokenUsageQuery } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import usagePricingConfig from '../../common/config/usage-pricing.config.js';
import { ExchangeRateService } from './exchange-rate.service.js';
import { aggregateUsage, estimateUsageCost } from './usage-accounting.js';

/** Budget of one call (NFR-2). */
export const LATENCY_BUDGET_MS = 30000;

function usageRange(from: string, to: string) {
  return {
    gte: new Date(`${from}T00:00:00+07:00`),
    lt: new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 86_400_000),
  };
}

function presentUsage<
  T extends {
    createdAt: Date;
    estimatedCostUsd: Prisma.Decimal | null;
    estimatedCostVnd: Prisma.Decimal | null;
  },
>(item: T) {
  return {
    ...item,
    createdAt: item.createdAt.toISOString(),
    estimatedCostUsd: item.estimatedCostUsd?.toString() ?? null,
    estimatedCostVnd: item.estimatedCostVnd?.toString() ?? null,
  };
}

/** Nearest-rank percentile of ascending values. */
function percentile(sorted: readonly number[], p: number): number | null {
  if (!sorted.length) return null;
  return sorted[
    Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  ];
}

export function latencyOf(
  rows: readonly { durationMs: number | null; status: string }[],
) {
  const values = rows
    .flatMap((row) => (row.durationMs === null ? [] : [row.durationMs]))
    .sort((a, b) => a - b);
  return {
    measuredCalls: values.length,
    p50Ms: percentile(values, 50),
    p95Ms: percentile(values, 95),
    maxMs: values.length ? values[values.length - 1] : null,
    timeoutCalls: rows.filter((row) => row.status === 'AI_TIMEOUT').length,
    overBudgetCalls: values.filter((value) => value > LATENCY_BUDGET_MS).length,
  };
}

@Injectable()
export class TokenUsageService {
  constructor(
    private readonly db: PrismaService,
    @Optional() private readonly currency?: ExchangeRateService,
    @Optional()
    @Inject(usagePricingConfig.KEY)
    private readonly pricing: ConfigType<typeof usagePricingConfig> = {},
  ) {}

  async history(user: Principal, query: AiHistoryQuery) {
    if (
      !user.roles.includes('ROLE_ADMIN') ||
      !user.permissions.includes('MANAGE_USERS')
    )
      throw new ForbiddenException();
    const dates = usageRange(query.from, query.to);
    const filters = [
      Prisma.sql`a."createdAt" >= ${dates.gte} AND a."createdAt" < ${dates.lt}`,
    ];
    if (query.model === '__unknown__')
      filters.push(Prisma.sql`a.model IS NULL`);
    else if (query.model) filters.push(Prisma.sql`a.model = ${query.model}`);
    if (query.outcome === 'success') filters.push(Prisma.sql`a.status = 'OK'`);
    if (query.outcome === 'failure')
      filters.push(Prisma.sql`a.status NOT IN ('OK', 'AI_TIMEOUT')`);
    if (query.outcome === 'timeout')
      filters.push(Prisma.sql`a.status = 'AI_TIMEOUT'`);
    if (query.task) filters.push(Prisma.sql`a."gameType" = ${query.task}`);
    if (query.userId)
      filters.push(Prisma.sql`a."userId" = ${query.userId}::uuid`);
    if (query.search)
      filters.push(
        Prisma.sql`strpos(lower(concat_ws(' ', u."fullName", u.email)), ${query.search.toLowerCase()}) > 0`,
      );
    if (query.keyword) {
      const word = query.keyword.toLowerCase();
      const codes = Object.entries(aiHistoryStatusText)
        .filter(([, label]) => label.toLowerCase().includes(word))
        .map(([code]) => code);
      filters.push(Prisma.sql`(strpos(lower(concat_ws(' ', a."requestId", a.status, a.model, a."gameType")), ${word}) > 0
        ${codes.length ? Prisma.sql`OR a.status IN (${Prisma.join(codes)})` : Prisma.empty})`);
    }
    return this.db.$transaction(
      async (tx) => {
        const [{ ids, total }] = await tx.$queryRaw<
          { ids: string[]; total: number }[]
        >(Prisma.sql`
        WITH matching AS (SELECT a.id, a."createdAt", a."totalTokens", a."gameType", a.status, u."fullName" FROM "AiTokenUsage" a JOIN "User" u USING ("userId") WHERE ${Prisma.join(filters, ' AND ')})
        SELECT ARRAY(SELECT m.id FROM matching m ORDER BY ${historyOrder(query.sort, query.dir)} LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}) AS ids,
               (SELECT count(*)::int FROM matching) AS total`);
        const rows = await tx.aiTokenUsage.findMany({
          where: { id: { in: ids } },
          include: {
            user: { select: { userId: true, fullName: true, email: true } },
          },
        });
        const models = await tx.aiTokenUsage.groupBy({
          by: ['model'],
          orderBy: { model: 'asc' },
        });
        const tasks = await tx.aiTokenUsage.groupBy({
          by: ['gameType'],
          orderBy: { gameType: 'asc' },
        });
        const byId = new Map(rows.map((row) => [row.id, presentUsage(row)]));
        return {
          total,
          items: ids.flatMap((id) => byId.get(id) ?? []),
          models: models.map((entry) => entry.model),
          tasks: tasks.map((entry) => entry.gameType),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async record(
    userId: string,
    request: AiUsageKey,
    status: string,
    usage?: TokenUsage | null,
    model?: string,
    durationMs?: number,
    pricingModel = model,
  ) {
    const priced = estimateUsageCost(pricingModel, usage, null, this.pricing);
    const fx = priced ? await this.currency?.current() : null;
    const rate = fx?.usdToVnd ?? null;
    const cost = estimateUsageCost(pricingModel, usage, rate, this.pricing);
    const createdAt = new Date();
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(createdAt);
    return this.db.aiTokenUsage.create({
      data: {
        userId,
        requestId: request.requestId,
        attempt: request.attempt,
        gameType: request.gameType,
        promptVersion: request.promptVersion ?? null,
        status,
        model: model ?? null,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        thoughtTokens: usage?.thoughtTokens ?? null,
        cachedTokens: usage?.cachedTokens ?? null,
        totalTokens: usage?.totalTokens ?? null,
        durationMs: durationMs === undefined ? null : Math.round(durationMs),
        usageDay: new Date(`${today}T00:00:00Z`),
        createdAt,
        estimatedCostUsd: cost?.usd ?? null,
        estimatedCostVnd: cost?.vnd ?? null,
        pricingVersion: cost?.version ?? null,
        usdToVnd: rate,
        fxFetchedAt: rate && fx ? new Date(fx.fetchedAt) : null,
      },
    });
  }

  async report(user: Principal, query: TokenUsageQuery, all: boolean) {
    if (
      all &&
      (!user.roles.includes('ROLE_ADMIN') ||
        !user.permissions.includes('MANAGE_USERS'))
    )
      throw new ForbiddenException();
    const userWhere = {
      ...(all
        ? {
            OR: [
              {
                roles: { some: { role: { code: 'ROLE_TEACHER' as const } } },
              },
              { userId: user.userId },
            ],
            ...(query.userId ? { userId: query.userId } : {}),
          }
        : { userId: user.userId }),
      ...(query.search
        ? {
            AND: [
              {
                OR: [
                  {
                    fullName: {
                      contains: query.search,
                      mode: 'insensitive' as const,
                    },
                  },
                  {
                    email: {
                      contains: query.search,
                      mode: 'insensitive' as const,
                    },
                  },
                ],
              },
            ],
          }
        : {}),
    } satisfies Prisma.UserWhereInput;
    const accountSelect = {
      userId: true,
      fullName: true,
      email: true,
    } as const;
    const ownUsers = all
      ? null
      : await this.db.user.findMany({
          where: userWhere,
          select: accountSelect,
          orderBy: { fullName: 'asc' },
        });
    // Date filters are Vietnamese calendar days, including the whole final day.
    const baseWhere = {
      ...(ownUsers
        ? { userId: { in: ownUsers.map((u) => u.userId) } }
        : { user: userWhere }),
      createdAt: usageRange(query.from, query.to),
    };
    const where = {
      ...baseWhere,
      ...(query.model
        ? { model: query.model === '__unknown__' ? null : query.model }
        : {}),
    };
    const [groups, items, count, durations, analytics, available] =
      await this.db.$transaction([
        this.db.aiTokenUsage.groupBy({
          by: ['userId'],
          where,
          _sum: {
            inputTokens: true,
            outputTokens: true,
            thoughtTokens: true,
            cachedTokens: true,
            totalTokens: true,
          },
          _count: { _all: true, totalTokens: true },
        }),
        this.db.aiTokenUsage.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          include: {
            user: { select: { userId: true, fullName: true, email: true } },
          },
        }),
        this.db.aiTokenUsage.count({ where }),
        this.db.aiTokenUsage.findMany({
          where: { ...where, durationMs: { not: null } },
          select: { durationMs: true, status: true },
          orderBy: { durationMs: 'asc' },
        }),
        this.db.aiTokenUsage.groupBy({
          by: ['model', 'usageDay', 'status'],
          where,
          _sum: {
            inputTokens: true,
            outputTokens: true,
            totalTokens: true,
            estimatedCostUsd: true,
            estimatedCostVnd: true,
          },
          _count: {
            _all: true,
            totalTokens: true,
            estimatedCostUsd: true,
            estimatedCostVnd: true,
          },
        }),
        this.db.aiTokenUsage.groupBy({ by: ['model'], where: baseWhere }),
      ]);
    const empty = () => ({
      calls: 0,
      unknownCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      thoughtTokens: 0,
      cachedTokens: 0,
      totalTokens: 0,
    });
    const totalsByUser = new Map(
      groups.map((g) => [
        g.userId,
        {
          calls: g._count._all,
          unknownCalls: g._count._all - g._count.totalTokens,
          inputTokens: g._sum.inputTokens ?? 0,
          outputTokens: g._sum.outputTokens ?? 0,
          thoughtTokens: g._sum.thoughtTokens ?? 0,
          cachedTokens: g._sum.cachedTokens ?? 0,
          totalTokens: g._sum.totalTokens ?? 0,
        },
      ]),
    );
    const summaryIds = all
      ? [...totalsByUser]
          .sort((a, b) => b[1].calls - a[1].calls || a[0].localeCompare(b[0]))
          .slice(0, 100)
          .map(([id]) => id)
      : [];
    const users =
      ownUsers ??
      (await this.db.user.findMany({
        where: {
          userId: { in: query.userId ? [query.userId] : summaryIds },
          AND: [userWhere],
        },
        select: accountSelect,
        orderBy: [{ fullName: 'asc' }, { userId: 'asc' }],
      }));
    const accounts = users.map((user) => ({
      ...user,
      totals: totalsByUser.get(user.userId) ?? empty(),
    }));
    const totals = empty();
    for (const accountTotals of totalsByUser.values())
      for (const key of Object.keys(totals) as (keyof typeof totals)[])
        totals[key] += accountTotals[key];
    return {
      totals,
      latency: latencyOf(durations),
      accounts,
      ...aggregateUsage(analytics ?? [], query.from, query.to),
      availableModels: (available ?? []).map((row) => row.model),
      exchangeRate: (await this.currency?.current()) ?? null,
      items: items.map(presentUsage),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: count,
        totalPages: Math.ceil(count / query.pageSize),
      },
    };
  }
}

/** Whitelisted sort keys only: the column comes from this table, never from the request. */
function historyOrder(sort: AiHistoryQuery['sort'], dir: AiHistoryQuery['dir']) {
  const columns: Record<AiHistoryQuery['sort'], string> = {
    time: 'm."createdAt"',
    user: 'lower(m."fullName")',
    task: 'm."gameType"',
    status: 'm.status',
    tokens: 'm."totalTokens"',
  };
  const order = dir === 'asc' ? 'ASC' : 'DESC';
  return Prisma.raw(`${columns[sort]} ${order} NULLS LAST, m."createdAt" DESC, m.id DESC`);
}
