import { batchReads } from './read-batch.js';

describe('batchReads', () => {
  it('shares one deadline across arrivals without reusing a prior result', async () => {
    vi.useFakeTimers();
    try {
      const fetch = vi.fn(async (keys: string[]) => keys);
      const read = batchReads(fetch, 2);
      const first = read('a');
      await vi.advanceTimersByTimeAsync(1);
      const second = read('b');
      expect(fetch).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(fetch.mock.calls).toEqual([[['a', 'b']]]);
      await expect(Promise.all([first, second])).resolves.toEqual(['a', 'b']);
      const next = read('a');
      await vi.advanceTimersByTimeAsync(2);
      await expect(next).resolves.toBe('a');
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('bounds a burst and preserves input order, duplicates and separate turns', async () => {
    const fetch = vi.fn(async (ids: number[]) => ids.map((id) => id * 2));
    const read = batchReads(fetch);
    const ids = Array.from({ length: 131 }, (_, i) => i % 9);
    expect(await Promise.all(ids.map(read))).toEqual(ids.map((id) => id * 2));
    expect(fetch.mock.calls.map(([keys]) => keys.length)).toEqual([64, 64, 3]);
    await read(0);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('rejects incomplete or failed reads and never retains them for a retry', async () => {
    const fetch = vi.fn(async (ids: string[]) => ids)
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValueOnce([]);
    const read = batchReads(fetch);
    const results = await Promise.allSettled([read('a'), read('b')]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    await expect(read('a')).rejects.toThrow('Expected one result');
    await expect(read('a')).resolves.toBe('a');
  });
});
