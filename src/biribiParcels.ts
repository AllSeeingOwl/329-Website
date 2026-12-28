import { redis, isRedisAvailable } from './redis';

/**
 * Biribi Parcel Lockers — private parcel storage. The only code that touches parcel data.
 *
 * Redis hash `biribi:parcels` holds one JSON parcel per address (field = "<hub>-<door>");
 * `biribi:opens` counts how often each was opened. Storage errors are passed to the caller.
 * Without Redis, parcels are kept in memory, but never in production: there they would vanish on
 * restart, so every read and write rejects instead.
 */

export interface BiribiAddress {
  hub: number;
  door: string;
}

export interface BiribiParcel extends BiribiAddress {
  sender: string;
  title: string;
  text: string;
  active: boolean;
}

export type StoredBiribiParcel = BiribiParcel & { id: string; opens: number };

const PARCELS_KEY = 'biribi:parcels';
const OPENS_KEY = 'biribi:opens';
const MAX_HUB = 380;
const MAX_PARCELS = 200;
const MAX_LENGTHS = { sender: 80, title: 120, text: 5000 } as const;
// Every door, in listing order: 00, 0, then 1-36.
const DOORS = ['00', ...Array.from({ length: 37 }, (_, i) => String(i))];

export const parseAddress = (hub: unknown, door: unknown): BiribiAddress | null => {
  if (typeof hub !== 'number' && typeof hub !== 'string') return null;
  if (typeof hub === 'string' && !/^\d+$/.test(hub.trim())) return null;
  const hubNumber = Number(hub);
  if (!Number.isInteger(hubNumber) || hubNumber < 1 || hubNumber > MAX_HUB) return null;
  if (typeof door !== 'string' || !DOORS.includes(door)) return null;
  return { hub: hubNumber, door };
};

const parseField = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maxLength ? trimmed : null;
};

export const parseParcel = (body: unknown): BiribiParcel | null => {
  if (!body || typeof body !== 'object') return null;
  const input = body as Record<string, unknown>;
  const address = parseAddress(input.hub, input.door);
  const sender = parseField(input.sender, MAX_LENGTHS.sender);
  const title = parseField(input.title, MAX_LENGTHS.title);
  const text = parseField(input.text, MAX_LENGTHS.text);
  const { active } = input;
  if (!address || !sender || !title || !text || typeof active !== 'boolean') return null;
  return { ...address, sender, title, text, active };
};

/** The hash commands used here, as provided by both Redis and the in-memory fallback. */
interface HashStore {
  hget(key: string, field: string): Promise<unknown>;
  hgetall(key: string): Promise<Record<string, unknown> | null>;
  hlen(key: string): Promise<number>;
  hset(key: string, values: Record<string, string>): Promise<unknown>;
  hsetnx(key: string, field: string, value: string): Promise<number>;
  hdel(key: string, field: string): Promise<number>;
  hincrby(key: string, field: string, increment: number): Promise<number>;
}

// In-memory fallback (local dev / tests). Bounded by the number of lockers that exist.
const inMemoryHashes = new Map<string, Map<string, string>>();

const inMemoryHash = (key: string): Map<string, string> => {
  let hash = inMemoryHashes.get(key);
  if (!hash) {
    hash = new Map();
    inMemoryHashes.set(key, hash);
  }
  return hash;
};

const inMemoryStore: HashStore = {
  hget: async (key, field) => inMemoryHash(key).get(field) ?? null,
  hgetall: async (key) => Object.fromEntries(inMemoryHash(key)),
  hlen: async (key) => inMemoryHash(key).size,
  hset: async (key, values) => {
    for (const [field, value] of Object.entries(values)) inMemoryHash(key).set(field, value);
  },
  hsetnx: async (key, field, value) => {
    if (inMemoryHash(key).has(field)) return 0;
    inMemoryHash(key).set(field, value);
    return 1;
  },
  hdel: async (key, field) => (inMemoryHash(key).delete(field) ? 1 : 0),
  hincrby: async (key, field, increment) => {
    const next = Number(inMemoryHash(key).get(field) ?? 0) + increment;
    inMemoryHash(key).set(field, String(next));
    return next;
  },
};

const getStore = (): HashStore => {
  if (isRedisAvailable()) return redis;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Redis is not configured: Biribi parcels are unavailable');
  }
  return inMemoryStore;
};

/** An address as one string, "<hub>-<door>": the storage field and the admin API's parcel id. */
export const toId = ({ hub, door }: BiribiAddress): string => `${hub}-${door}`;

// The Upstash client may hand back stored JSON already parsed.
const decodeParcel = (raw: unknown): BiribiParcel =>
  (typeof raw === 'string' ? JSON.parse(raw) : raw) as BiribiParcel;

export const listParcels = async (): Promise<StoredBiribiParcel[]> => {
  const store = getStore();
  const [parcels, opens] = await Promise.all([
    store.hgetall(PARCELS_KEY),
    store.hgetall(OPENS_KEY),
  ]);
  return Object.entries(parcels ?? {})
    .map(([id, raw]) => ({ ...decodeParcel(raw), id, opens: Number(opens?.[id] ?? 0) }))
    .sort((a, b) => a.hub - b.hub || DOORS.indexOf(a.door) - DOORS.indexOf(b.door));
};

export const findActiveParcel = async (address: BiribiAddress): Promise<BiribiParcel | null> => {
  const raw = await getStore().hget(PARCELS_KEY, toId(address));
  if (!raw) return null;
  const parcel = decodeParcel(raw);
  return parcel.active ? parcel : null;
};

export const createParcel = async (p: BiribiParcel): Promise<'ok' | 'taken' | 'full'> => {
  const store = getStore();
  const id = toId(p);
  if ((await store.hlen(PARCELS_KEY)) >= MAX_PARCELS) {
    return (await store.hget(PARCELS_KEY, id)) ? 'taken' : 'full';
  }
  if (!(await store.hsetnx(PARCELS_KEY, id, JSON.stringify(p)))) return 'taken';
  await store.hdel(OPENS_KEY, id); // a new parcel starts unopened
  return 'ok';
};

export const updateParcel = async (
  id: string,
  p: BiribiParcel
): Promise<'ok' | 'taken' | 'missing'> => {
  const store = getStore();
  if (!(await store.hget(PARCELS_KEY, id))) return 'missing';

  const newId = toId(p);
  const value = JSON.stringify(p);
  if (newId === id) {
    await store.hset(PARCELS_KEY, { [id]: value });
    return 'ok';
  }

  // Claim the new address before giving up the old one, so a failure cannot lose the parcel.
  // A failure part-way can leave it at both addresses: the admin deletes the unwanted one.
  const opens = Number((await store.hget(OPENS_KEY, id)) ?? 0);
  if (!(await store.hsetnx(PARCELS_KEY, newId, value))) return 'taken';
  await store.hset(OPENS_KEY, { [newId]: String(opens) });
  await store.hdel(PARCELS_KEY, id);
  await store.hdel(OPENS_KEY, id);
  return 'ok';
};

export const deleteParcel = async (id: string): Promise<boolean> => {
  const store = getStore();
  const removed = await store.hdel(PARCELS_KEY, id);
  await store.hdel(OPENS_KEY, id);
  return removed > 0;
};

export const recordOpen = async (address: BiribiAddress): Promise<void> => {
  await getStore().hincrby(OPENS_KEY, toId(address), 1);
};

export const resetBiribiParcels = (): void => {
  inMemoryHashes.clear();
};
