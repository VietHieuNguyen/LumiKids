import { Prisma } from '../../generated/prisma/client.js';
import type { TokenUsage } from '@lumikids/ai-client';

type Price = { input: number; output: number; cached: number; version: string };
// Google standard paid-tier token rates, verified 2026-12-05. Excludes tools and cache storage.
// https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite
const prices: Record<string, Price> = {
  'gemini-3.5-flash-lite': { input: 0.30, output: 2.50, cached: 0.03, version: 'google-standard-2026-12-05' },
};

export function estimateUsageCost(model: string | undefined, usage: TokenUsage | null | undefined, rate: string | null, overrides: Record<string, Price> = {}) {
  const price = model ? (Object.hasOwn(overrides, model) ? overrides[model] : Object.hasOwn(prices, model) ? prices[model] : undefined) : undefined;
  if (!price || !usage || usage.cachedTokens > usage.inputTokens || usage.inputTokens + usage.outputTokens + usage.thoughtTokens !== usage.totalTokens) return null;
  const usd = new Prisma.Decimal(usage.inputTokens - usage.cachedTokens).mul(price.input)
    .add(new Prisma.Decimal(usage.cachedTokens).mul(price.cached))
    .add(new Prisma.Decimal(usage.outputTokens + usage.thoughtTokens).mul(price.output)).div(1_000_000);
  return { usd: usd.toFixed(12), vnd: rate === null ? null : usd.mul(rate).toFixed(6), version: price.version };
}

export function parseVcbRate(xml: string): string | null {
  const row = xml.match(/<Exrate\b[^>]*\bCurrencyCode=["']USD["'][^>]*\/?\s*>/i)?.[0];
  const value = row?.match(/\bSell=["']([^"']+)["']/i)?.[1]?.replace(/,/g, '');
  if (!value || !/^\d+(?:\.\d+)?$/.test(value) || Number(value) <= 0) return null;
  return value;
}

type Amount = { toString(): string } | string | null;
export type UsageGroup = {
  model: string | null; usageDay: Date; status: string;
  _count: { _all: number; totalTokens: number; estimatedCostUsd: number; estimatedCostVnd: number };
  _sum: { totalTokens: number | null; inputTokens: number | null; outputTokens: number | null; estimatedCostUsd: Amount; estimatedCostVnd: Amount };
};
function bucket() {
  return { calls: 0, failedCalls: 0, unknownCalls: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, priced: 0, converted: 0, usd: new Prisma.Decimal(0), vnd: new Prisma.Decimal(0) };
}
function add(target: ReturnType<typeof bucket>, row: UsageGroup) {
  target.calls += row._count._all;
  target.failedCalls += row.status === 'OK' ? 0 : row._count._all;
  target.unknownCalls += row._count._all - row._count.totalTokens;
  target.inputTokens += row._sum.inputTokens ?? 0;
  target.outputTokens += row._sum.outputTokens ?? 0;
  target.totalTokens += row._sum.totalTokens ?? 0;
  target.priced += row._count.estimatedCostUsd;
  target.converted += row._count.estimatedCostVnd;
  if (row._sum.estimatedCostUsd !== null) target.usd = target.usd.add(row._sum.estimatedCostUsd.toString());
  if (row._sum.estimatedCostVnd !== null) target.vnd = target.vnd.add(row._sum.estimatedCostVnd.toString());
}
function finish(value: ReturnType<typeof bucket>) {
  const { usd, vnd, priced, converted, ...counts } = value;
  return { ...counts, costs: { usd: priced || !value.calls ? usd.toFixed(12) : null, vnd: converted || !value.calls ? vnd.toFixed(6) : null, unpricedCalls: value.calls - priced, unconvertedCalls: value.calls - converted } };
}
export function aggregateUsage(groups: readonly UsageGroup[], from: string, to: string) {
  const models = new Map<string | null, ReturnType<typeof bucket>>();
  const days = new Map<string, ReturnType<typeof bucket>>();
  const total = bucket();
  for (let time = Date.parse(from); time <= Date.parse(to); time += 86400000) days.set(new Date(time).toISOString().slice(0, 10), bucket());
  for (const row of groups) {
    const model = models.get(row.model) ?? bucket(); add(model, row); models.set(row.model, model);
    const daily = days.get(row.usageDay.toISOString().slice(0, 10)); if (daily) add(daily, row);
    add(total, row);
  }
  return { costs: finish(total).costs,
    models: [...models].map(([model, data]) => ({ model, ...finish(data) })).sort((a, b) => b.calls - a.calls),
    daily: [...days].map(([date, data]) => ({ date, ...finish(data) })),
  };
}
