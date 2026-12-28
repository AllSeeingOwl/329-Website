/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  BiribiParcel,
  createParcel,
  deleteParcel,
  findActiveParcel,
  listParcels,
  parseAddress,
  parseParcel,
  recordOpen,
  resetBiribiParcels,
  updateParcel,
} from '../src/biribiParcels';

// A minimal stand-in for the Upstash hash commands. Like the real client, it hands back stored
// JSON already parsed.
let mockRedisOn = false;
const mockHashes = new Map<string, Map<string, string>>();
const mockHash = (key: string) => {
  if (!mockHashes.has(key)) mockHashes.set(key, new Map());
  return mockHashes.get(key)!;
};
const mockParse = (raw: string | undefined) => (raw === undefined ? null : JSON.parse(raw));
const mockRedis = {
  hget: jest.fn(),
  hgetall: jest.fn(),
  hlen: jest.fn(),
  hset: jest.fn(),
  hsetnx: jest.fn(),
  hdel: jest.fn(),
  hincrby: jest.fn(),
};
const installMockRedis = () => {
  mockRedis.hget.mockImplementation(async (k: string, f: string) => mockParse(mockHash(k).get(f)));
  mockRedis.hgetall.mockImplementation(async (k: string) =>
    mockHash(k).size
      ? Object.fromEntries([...mockHash(k)].map(([f, v]) => [f, mockParse(v)]))
      : null
  );
  mockRedis.hlen.mockImplementation(async (k: string) => mockHash(k).size);
  mockRedis.hset.mockImplementation(async (k: string, values: Record<string, unknown>) => {
    for (const [f, v] of Object.entries(values)) mockHash(k).set(f, String(v));
    return 1;
  });
  mockRedis.hsetnx.mockImplementation(async (k: string, f: string, v: string) => {
    if (mockHash(k).has(f)) return 0;
    mockHash(k).set(f, v);
    return 1;
  });
  mockRedis.hdel.mockImplementation(async (k: string, f: string) =>
    mockHash(k).delete(f) ? 1 : 0
  );
  mockRedis.hincrby.mockImplementation(async (k: string, f: string, by: number) => {
    const next = Number(mockHash(k).get(f) || 0) + by;
    mockHash(k).set(f, String(next));
    return next;
  });
};

jest.mock('../src/redis', () => ({
  isRedisAvailable: () => mockRedisOn,
  get redis() {
    return mockRedis;
  },
}));

// Cypress's chai and mocha typings shadow Jest's globals in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;
const describe = (globalThis as any).describe as jest.Describe;
const it = (globalThis as any).it as jest.It;

const parcel = (over: Partial<BiribiParcel> = {}): BiribiParcel => ({
  hub: 12,
  door: '0',
  sender: 'Test Sender',
  title: 'Test Title',
  text: 'Test text',
  active: true,
  ...over,
});

const originalNodeEnv = process.env.NODE_ENV;

beforeEach(() => {
  mockRedisOn = false;
  mockHashes.clear();
  jest.resetAllMocks();
  installMockRedis();
  resetBiribiParcels();
});

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
});

describe('parseAddress', () => {
  it('reads a hub typed with leading zeros, spaces or as a number', () => {
    expect(parseAddress('007', '00')).toEqual({ hub: 7, door: '00' });
    expect(parseAddress(' 7 ', '0')).toEqual({ hub: 7, door: '0' });
    expect(parseAddress(7, '36')).toEqual({ hub: 7, door: '36' });
    expect(parseAddress('380', '1')).toEqual({ hub: 380, door: '1' });
  });

  it.each([0, 381, 1.5, -1, '0', '381', '1.5', '1e2', '', '  ', null, undefined, {}, [7], true])(
    'rejects hub %p',
    (hub) => {
      expect(parseAddress(hub, '1')).toBeNull();
    }
  );

  it.each(['37', '07', '000', '', ' 1', 0, 1, null, undefined])('rejects door %p', (door) => {
    expect(parseAddress('7', door)).toBeNull();
  });
});

describe('parseParcel', () => {
  it('trims fields, keeps line breaks and drops unknown keys', () => {
    expect(
      parseParcel({
        hub: ' 012 ',
        door: '00',
        sender: '  A  ',
        title: ' B ',
        text: '\n one\ntwo \n',
        active: false,
        opens: 99,
        id: '1-1',
      })
    ).toEqual({ hub: 12, door: '00', sender: 'A', title: 'B', text: 'one\ntwo', active: false });
  });

  it.each([
    ['sender', 80],
    ['title', 120],
    ['text', 5000],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(parseParcel(parcel({ [field]: 'x'.repeat(max) }))).not.toBeNull();
    expect(parseParcel(parcel({ [field]: 'x'.repeat(max + 1) }))).toBeNull();
    expect(parseParcel(parcel({ [field]: '   ' }))).toBeNull();
    expect(parseParcel({ ...parcel(), [field]: 5 })).toBeNull();
    expect(parseParcel({ ...parcel(), [field]: undefined })).toBeNull();
  });

  it('rejects a bad address, a non-boolean active and a non-object body', () => {
    expect(parseParcel(parcel({ hub: 381 }))).toBeNull();
    expect(parseParcel(parcel({ door: '37' }))).toBeNull();
    expect(parseParcel({ ...parcel(), active: 'true' })).toBeNull();
    expect(parseParcel(null)).toBeNull();
    expect(parseParcel('parcel')).toBeNull();
  });
});

describe.each([
  ['in-memory', false],
  ['Redis', true],
])('parcel storage (%s)', (_name, useRedis) => {
  beforeEach(() => {
    mockRedisOn = useRedis;
  });

  it('keeps door 0 and door 00 apart', async () => {
    await createParcel(parcel({ door: '0' }));
    expect(await findActiveParcel({ hub: 12, door: '00' })).toBeNull();
    expect(await findActiveParcel({ hub: 12, door: '0' })).toEqual(parcel({ door: '0' }));
    expect(await createParcel(parcel({ door: '00' }))).toBe('ok');
  });

  it('returns null for a switched-off parcel', async () => {
    await createParcel(parcel({ active: false }));
    expect(await findActiveParcel({ hub: 12, door: '0' })).toBeNull();
  });

  it('lists by hub, then 00, 0, 1-36, with id and open count', async () => {
    for (const [hub, door] of [
      [12, '10'],
      [12, '2'],
      [12, '0'],
      [100, '1'],
      [12, '00'],
      [3, '36'],
    ] as const) {
      await createParcel(parcel({ hub, door }));
    }
    await recordOpen({ hub: 12, door: '00' });
    const list = await listParcels();
    expect(list.map((p) => p.id)).toEqual(['3-36', '12-00', '12-0', '12-2', '12-10', '100-1']);
    expect(list[1]).toEqual({ ...parcel({ door: '00' }), id: '12-00', opens: 1 });
    expect(list[2].opens).toBe(0);
  });

  it('refuses a used address and keeps the first parcel', async () => {
    expect(await createParcel(parcel())).toBe('ok');
    expect(await createParcel(parcel({ title: 'Other' }))).toBe('taken');
    expect((await listParcels()).map((p) => p.title)).toEqual(['Test Title']);
  });

  it('holds at most 200 parcels', async () => {
    for (let hub = 1; hub <= 200; hub++) await createParcel(parcel({ hub }));
    expect(await createParcel(parcel({ hub: 201 }))).toBe('full');
    expect(await createParcel(parcel({ hub: 5 }))).toBe('taken');
    expect(await listParcels()).toHaveLength(200);
    // Editing and moving still work when full.
    expect(await updateParcel('1-0', parcel({ hub: 300 }))).toBe('ok');
    expect(await listParcels()).toHaveLength(200);
  });

  it('edits in place and keeps the open count', async () => {
    await createParcel(parcel());
    await recordOpen({ hub: 12, door: '0' });
    expect(await updateParcel('12-0', parcel({ title: 'Edited' }))).toBe('ok');
    expect(await listParcels()).toEqual([{ ...parcel({ title: 'Edited' }), id: '12-0', opens: 1 }]);
  });

  it('moves to a free address with its open count', async () => {
    await createParcel(parcel());
    await recordOpen({ hub: 12, door: '0' });
    await recordOpen({ hub: 12, door: '0' });
    expect(await updateParcel('12-0', parcel({ door: '00' }))).toBe('ok');
    expect(await listParcels()).toEqual([{ ...parcel({ door: '00' }), id: '12-00', opens: 2 }]);
    // Nothing is left behind at the old address.
    await createParcel(parcel());
    expect((await listParcels()).find((p) => p.id === '12-0')!.opens).toBe(0);
  });

  it('refuses to move onto a used address and changes neither parcel', async () => {
    await createParcel(parcel({ title: 'First' }));
    await createParcel(parcel({ door: '00', title: 'Second' }));
    await recordOpen({ hub: 12, door: '0' });
    const before = await listParcels();
    expect(await updateParcel('12-0', parcel({ door: '00', title: 'Moved' }))).toBe('taken');
    expect(await listParcels()).toEqual(before);
  });

  it('reports a missing parcel on update', async () => {
    expect(await updateParcel('12-0', parcel())).toBe('missing');
    expect(await listParcels()).toEqual([]);
  });

  it('deletes a parcel and its open count', async () => {
    await createParcel(parcel());
    await recordOpen({ hub: 12, door: '0' });
    expect(await deleteParcel('12-0')).toBe(true);
    expect(await deleteParcel('12-0')).toBe(false);
    await createParcel(parcel());
    expect((await listParcels())[0].opens).toBe(0);
  });
});

describe('storage failures', () => {
  const address = { hub: 12, door: '0' };
  const everyCall: [string, () => Promise<unknown>][] = [
    ['listParcels', () => listParcels()],
    ['findActiveParcel', () => findActiveParcel(address)],
    ['createParcel', () => createParcel(parcel())],
    ['updateParcel', () => updateParcel('12-0', parcel())],
    ['deleteParcel', () => deleteParcel('12-0')],
    ['recordOpen', () => recordOpen(address)],
  ];

  it.each(everyCall)('%s rejects when Redis fails', async (_name, call) => {
    mockRedisOn = true;
    Object.values(mockRedis).forEach((command) =>
      command.mockRejectedValue(new Error('redis down'))
    );
    await expect(call()).rejects.toThrow('redis down');
  });

  it.each(everyCall)('%s rejects in production without Redis', async (_name, call) => {
    process.env.NODE_ENV = 'production';
    await expect(call()).rejects.toThrow('Redis is not configured');
  });
});
