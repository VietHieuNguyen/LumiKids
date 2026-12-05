import { ExchangeRateService } from './exchange-rate.service.js';

describe('exchange rate failure isolation', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('returns unavailable FX when the cache cannot be read', async () => {
    const db = { aiExchangeRate: { findFirst: vi.fn().mockRejectedValue(new Error('cache unavailable')) } };
    await expect(new ExchangeRateService(db as never).current()).resolves.toBeNull();
  });
  it('does not call an external source when reading the saved reference', async () => {
    const fetchRate = vi.fn(); vi.stubGlobal('fetch', fetchRate);
    const db = { aiExchangeRate: { findFirst: vi.fn().mockResolvedValue(null) } };
    expect(await new ExchangeRateService(db as never).current()).toBeNull();
    expect(fetchRate).not.toHaveBeenCalled();
  });
  it('explicit sync fetches a new quote even when a recent quote is saved', async () => {
    const fetchRate = vi.fn().mockResolvedValue(new Response('<ExrateList><DateTime>2026-12-05</DateTime><Exrate CurrencyCode="USD" Sell="26,280" /></ExrateList>'));
    vi.stubGlobal('fetch', fetchRate);
    const tx = { aiExchangeRate: { create: vi.fn(async ({ data }: { data: { usdToVnd: string; quotedAt: string } }) => ({ ...data, fetchedAt: new Date() })) }, $executeRaw: vi.fn().mockResolvedValue(1) };
    const db = { ...tx, $transaction: (work: (client: typeof tx) => Promise<unknown>) => work(tx) };
    expect(await new ExchangeRateService(db as never).sync()).toMatchObject({ usdToVnd: '26280', stale: false });
    expect(fetchRate).toHaveBeenCalledTimes(1);
  });
  it('reports sync failure when conversion cannot be committed with the quote', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<Exrate CurrencyCode="USD" Sell="26,280" />')));
    const quote = { usdToVnd: '26280', fetchedAt: new Date(), quotedAt: null };
    const tx = { aiExchangeRate: { create: vi.fn().mockResolvedValue(quote) }, $executeRaw: vi.fn().mockRejectedValue(new Error('conversion unavailable')) };
    const db = { ...tx, $transaction: (work: (client: typeof tx) => Promise<unknown>) => work(tx) };
    await expect(new ExchangeRateService(db as never).sync()).rejects.toMatchObject({ status: 503 });
  });
});
