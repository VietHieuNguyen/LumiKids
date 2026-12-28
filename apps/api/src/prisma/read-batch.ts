/** Collect concurrent keys up to the dispatch deadline. Never reuse completed results. */
export function batchReads<K, V>(
  read: (keys: K[]) => Promise<V[]>,
  windowMs = 0,
): (key: K) => Promise<V> {
  type Entry = { key: K; resolve: (value: V) => void; reject: (error: unknown) => void };
  let pending: Entry[] = [];

  async function flush(entries: Entry[]) {
    if (entries === pending) pending = [];
    try {
      const results = await read(entries.map((entry) => entry.key));
      if (results.length !== entries.length)
        throw new Error('Expected one result per read');
      entries.forEach((entry, i) => entry.resolve(results[i]));
    } catch (error) {
      entries.forEach((entry) => entry.reject(error));
    }
  }

  return (key) => new Promise<V>((resolve, reject) => {
    if (!pending.length) {
      if (windowMs > 0) setTimeout(flush, windowMs, pending);
      else setImmediate(flush, pending);
    }
    pending.push({ key, resolve, reject });
    if (pending.length === 64) pending = [];
  });
}
