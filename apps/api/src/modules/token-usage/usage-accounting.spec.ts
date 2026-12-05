import { estimateUsageCost, aggregateUsage, parseVcbRate } from './usage-accounting.js';

describe('AI usage accounting', () => {
  const usage = { inputTokens: 1000, outputTokens: 100, thoughtTokens: 50, cachedTokens: 200, totalTokens: 1150 };
  it('charges cached input once and includes separately reported thinking output', () => {
    expect(estimateUsageCost('gemini-3.5-flash-lite', usage, '25000')).toMatchObject({ usd: '0.000621000000', vnd: '15.525000', version: 'google-standard-2026-12-05' });
  });
  it('keeps missing models, usage and exchange rates unknown', () => {
    expect(estimateUsageCost('unpriced-model', usage, '25000')).toBeNull();
    expect(estimateUsageCost('gemini-3.5-flash-lite', null, '25000')).toBeNull();
    expect(estimateUsageCost('gemini-3.5-flash-lite', usage, null)?.vnd).toBeNull();
  });
  it('treats Object prototype property names as unknown models', () => {
    expect(estimateUsageCost('constructor', usage, null)).toBeNull();
    expect(estimateUsageCost('__proto__', usage, null)).toBeNull();
  });
  it('does not price a total-only or inconsistent provider breakdown as zero', () => {
    expect(estimateUsageCost('gemini-3.5-flash-lite', { inputTokens: 0, outputTokens: 0, thoughtTokens: 0, cachedTokens: 0, totalTokens: 100 }, null)).toBeNull();
  });
  it('extracts the USD selling rate without confusing buying rates or inventing missing data', () => {
    expect(parseVcbRate('<ExrateList><Exrate Buy="25,000" CurrencyCode="USD" Transfer="25,100" Sell="26,300.00" /></ExrateList>')).toBe('26300.00');
    expect(parseVcbRate('<Exrate CurrencyCode="EUR" Sell="30000" />')).toBeNull();
    expect(parseVcbRate('<Exrate CurrencyCode="USD" Sell="0" />')).toBeNull();
  });
  it('aggregates the complete model/day scope, preserves unknown cost and fills zero-activity days', () => {
    const group = (model: string | null, date: string, status: string, cost: string | null) => ({ model, usageDay: new Date(date), status, _count: { _all: 1, totalTokens: 1, estimatedCostUsd: cost === null ? 0 : 1, estimatedCostVnd: cost === null ? 0 : 1 }, _sum: { ...usage, estimatedCostUsd: cost, estimatedCostVnd: cost === null ? null : '25000' } });
    const result = aggregateUsage([group('model-a', '2026-12-01', 'OK', '1'), group('model-a', '2026-12-01', 'AI_OUTPUT_INVALID', '2'), group(null, '2026-12-03', 'AI_TIMEOUT', null)], '2026-12-01', '2026-12-03');
    expect(result.models.find(m => m.model === 'model-a')).toMatchObject({ calls: 2, failedCalls: 1, costs: { usd: '3.000000000000' } });
    expect(result.costs).toMatchObject({ usd: '3.000000000000', unpricedCalls: 1 });
    expect(result.daily).toHaveLength(3);
    expect(result.daily[1]).toMatchObject({ date: '2026-12-02', calls: 0, costs: { usd: '0.000000000000' } });
    expect(result.daily[2].costs.usd).toBeNull();
    expect(result.models.find(m => m.model === null)?.calls).toBe(1);
  });
});
