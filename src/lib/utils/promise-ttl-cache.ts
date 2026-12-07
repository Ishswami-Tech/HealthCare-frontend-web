/**
 * Process-local cache of async results with a time-to-live.
 *
 * - Concurrent calls for the same key share one in-flight load (no duplicate upstream calls).
 * - A successful result is kept for `ttlMs`; a failed load is remembered for `failureTtlMs`, so a
 *   failing upstream is not retried on every request.
 * - At most `maxEntries` keys are kept; the oldest entry is dropped first.
 *
 * Each server instance has its own cache; nothing is shared or persisted.
 */
export interface PromiseTtlCacheOptions {
  ttlMs: number;
  failureTtlMs: number;
  maxEntries: number;
  /** Clock, for tests. */
  now?: () => number;
}

interface CacheEntry<T> {
  expiresAt: number;
  value: Promise<T>;
}

export type PromiseTtlCache<T> = (key: string, load: () => Promise<T>) => Promise<T>;

export function createPromiseTtlCache<T>(options: PromiseTtlCacheOptions): PromiseTtlCache<T> {
  const now = options.now ?? Date.now;
  const entries = new Map<string, CacheEntry<T>>();

  return (key, load) => {
    const cached = entries.get(key);
    if (cached && cached.expiresAt > now()) {
      return cached.value;
    }
    entries.delete(key);

    const value = load();
    // While the load runs, every caller shares it; its outcome then sets how long it is kept.
    const entry: CacheEntry<T> = { expiresAt: Number.POSITIVE_INFINITY, value };
    entries.set(key, entry);
    value.then(
      () => {
        entry.expiresAt = now() + options.ttlMs;
      },
      () => {
        entry.expiresAt = now() + options.failureTtlMs;
      }
    );

    while (entries.size > options.maxEntries) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      entries.delete(oldest);
    }
    return value;
  };
}
