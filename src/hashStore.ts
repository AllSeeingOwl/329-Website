import { redis, isRedisAvailable } from './redis';

/** The hash commands used by the site's stores, as provided by Redis and the in-memory fallback. */
export interface HashStore {
  hget(key: string, field: string): Promise<unknown>;
  hgetall(key: string): Promise<Record<string, unknown> | null>;
  hlen(key: string): Promise<number>;
  hset(key: string, values: Record<string, string>): Promise<unknown>;
  hsetnx(key: string, field: string, value: string): Promise<number>;
  hdel(key: string, field: string): Promise<number>;
  hincrby(key: string, field: string, increment: number): Promise<number>;
}

/**
 * Redis hashes, or memory when Redis is not configured (local dev and tests). Never memory in
 * production, where the data would vanish on restart: there getStore() throws instead.
 * Callers bound how many entries they add.
 */
export const createHashStore = (
  label: string
): { getStore: () => HashStore; reset: () => void } => {
  const hashes = new Map<string, Map<string, string>>();

  const hashFor = (key: string): Map<string, string> => {
    let hash = hashes.get(key);
    if (!hash) {
      hash = new Map();
      hashes.set(key, hash);
    }
    return hash;
  };

  const memory: HashStore = {
    hget: async (key, field) => hashFor(key).get(field) ?? null,
    hgetall: async (key) => Object.fromEntries(hashFor(key)),
    hlen: async (key) => hashFor(key).size,
    hset: async (key, values) => {
      for (const [field, value] of Object.entries(values)) hashFor(key).set(field, value);
    },
    hsetnx: async (key, field, value) => {
      if (hashFor(key).has(field)) return 0;
      hashFor(key).set(field, value);
      return 1;
    },
    hdel: async (key, field) => (hashFor(key).delete(field) ? 1 : 0),
    hincrby: async (key, field, increment) => {
      const next = Number(hashFor(key).get(field) ?? 0) + increment;
      hashFor(key).set(field, String(next));
      return next;
    },
  };

  return {
    getStore: () => {
      if (isRedisAvailable()) return redis;
      if (process.env.NODE_ENV === 'production') {
        throw new Error(`Redis is not configured: ${label} are unavailable`);
      }
      return memory;
    },
    reset: () => hashes.clear(),
  };
};
