/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import request from 'supertest';
import app from '../server';
import { setActivePhase, MLTK_PHASES } from '../db';
import { createAdminSession } from '../src/middleware/adminAuth';
import { resetBiribiRateLimit, regionForHub } from '../src/biribiLockers';
import { misdeliveryFor } from '../src/biribiMisdeliveries';
import * as parcels from '../src/biribiParcels';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;
const it = (globalThis as any).it as jest.It;

const fakeParcel = (overrides: Partial<parcels.BiribiParcel> = {}): parcels.BiribiParcel => ({
  hub: 7,
  door: '00',
  sender: 'FAKE SENDER',
  title: 'FAKE TITLE',
  text: 'FAKE TEXT',
  active: true,
  ...overrides,
});

const pull = (hub: unknown, door: unknown) =>
  request(app).post('/api/biribi/pull').send({ hub, door });

const opensFor = async (id: string) =>
  (await parcels.listParcels()).find((p) => p.id === id)?.opens;

beforeEach(async () => {
  parcels.resetBiribiParcels();
  resetBiribiRateLimit();
  await setActivePhase('phase2_5');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await setActivePhase('phase1');
});

describe('regionForHub', () => {
  it.each([
    [1, 'everywhere'],
    [200, 'everywhere'],
    [201, 'there'],
    [300, 'there'],
    [301, 'village'],
    [352, 'village'],
    [353, 'dead'],
    [380, 'dead'],
  ])('places hub %i in %s', (hub, region) => {
    expect(regionForHub(hub)).toBe(region);
  });
});

describe('misdeliveryFor', () => {
  it('always gives an address the same misdelivery, from its own region', () => {
    const first = misdeliveryFor({ hub: 210, door: '5' });
    expect(misdeliveryFor({ hub: 210, door: '5' })).toBe(first);
    expect([
      'A steel-toed boot, travelling at 60mph. The crowd had bet on a hat.',
      'Half a sandwich. The crowd is arguing about who ate the other half.',
      "A bag of somebody else's rubbish. The crowd cheers anyway.",
      'A single boxing glove. Its owner is behind you.',
    ]).toContain(first);
  });

  it('can reach all four misdeliveries of a region', () => {
    const seen = new Set(['1', '2', '3', '4'].map((door) => misdeliveryFor({ hub: 1, door })));
    expect(seen.size).toBe(4);
  });
});

describe('POST /api/biribi/pull', () => {
  it('returns the parcel at an address and counts the open', async () => {
    await parcels.createParcel(fakeParcel());

    const res = await pull(7, '00');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'parcel',
      region: 'everywhere',
      sender: 'FAKE SENDER',
      title: 'FAKE TITLE',
      text: 'FAKE TEXT',
    });
    expect(await opensFor('7-00')).toBe(1);
  });

  it("treats hub '007' with spaces as hub 7", async () => {
    await parcels.createParcel(fakeParcel());

    const res = await pull(' 007 ', '00');

    expect(res.body.status).toBe('parcel');
  });

  it("keeps door '0' and door '00' apart", async () => {
    await parcels.createParcel(fakeParcel());

    const res = await pull(7, '0');

    expect(res.body.status).toBe('misdelivery');
  });

  it('answers a switched-off parcel exactly like an empty locker', async () => {
    const absent = await pull(302, '14');
    await parcels.createParcel(fakeParcel({ hub: 302, door: '14', active: false }));
    const switchedOff = await pull(302, '14');

    expect(absent.status).toBe(200);
    expect(absent.body).toEqual({
      status: 'misdelivery',
      region: 'village',
      text: misdeliveryFor({ hub: 302, door: '14' }),
    });
    expect(switchedOff.status).toBe(200);
    expect(switchedOff.body).toEqual(absent.body);
    expect(await opensFor('302-14')).toBe(0);
  });

  it.each([
    [0, '1'],
    [381, '1'],
    ['seven', '1'],
    [7, '37'],
    [7, 5],
    [undefined, undefined],
  ])('rejects the address %p / %p', async (hub, door) => {
    const res = await pull(hub, door);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ status: 'invalid' });
  });

  it('rejects a request with no body', async () => {
    const res = await request(app).post('/api/biribi/pull');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ status: 'invalid' });
  });

  it('is closed to the public while the page is held back', async () => {
    await parcels.createParcel(fakeParcel());
    await setActivePhase('phase2');

    const res = await pull(7, '00');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ status: 'closed' });
    expect(await opensFor('7-00')).toBe(0);
  });

  it('is closed, not invalid, for a bad address while the page is held back', async () => {
    await setActivePhase('phase2');

    const res = await pull(381, '1');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ status: 'closed' });
  });

  it.each(['phase2', 'phase2_5'])(
    'lets an admin preview in %s without counting the open',
    async (phaseId) => {
      await parcels.createParcel(fakeParcel());
      await setActivePhase(phaseId);
      const session = await createAdminSession('127.0.0.1');

      const res = await pull(7, '00').set('Authorization', `Bearer ${session?.token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('parcel');
      expect(await opensFor('7-00')).toBe(0);
    }
  );

  it('jams after 20 pulls, before any other check', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await pull(1, '1')).status).toBe(200);
    }
    await setActivePhase('phase2');

    const res = await pull('nonsense', '1');

    expect(res.status).toBe(429);
    expect(res.body).toEqual({ status: 'jammed' });
  });

  it('reports the network down when storage fails, without logging the address', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest
      .spyOn(parcels, 'findActiveParcel')
      .mockRejectedValue(new Error('boom, command was: ["hget","biribi:parcels","7-00"]'));

    const res = await pull(7, '00');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'network_down' });
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain('7-00');
  });

  it('reports the network down when an outage makes the phase read as held back', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(parcels, 'findActiveParcel').mockRejectedValue(new Error('boom'));
    await setActivePhase('phase1');

    const res = await pull(7, '00');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'network_down' });
  });

  it('still returns the parcel when the open cannot be counted', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    await parcels.createParcel(fakeParcel());
    jest
      .spyOn(parcels, 'recordOpen')
      .mockRejectedValue(new Error('boom, command was: ["hincrby","biribi:opens","7-00",1]'));

    const res = await pull(7, '00');

    expect(res.status).toBe(200);
    expect(res.body.text).toBe('FAKE TEXT');
    expect(log).toHaveBeenCalled();
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain('7-00');
    expect(logged).not.toContain('FAKE');
  });
});

describe('Phase 2.5 release', () => {
  it('releases everything in Phase 2 plus the lockers', () => {
    const phase2 = MLTK_PHASES.find((p) => p.id === 'phase2');
    const phase = MLTK_PHASES.find((p) => p.id === 'phase2_5');

    expect(phase?.activeModules).toEqual([...(phase2?.activeModules ?? []), 'biribi-lockers.html']);
    expect(phase?.heldBackModules).toEqual([]);
  });

  it('holds the locker page back in Phase 2 and serves it in Phase 2.5', async () => {
    await setActivePhase('phase2');
    expect((await request(app).get('/biribi-lockers')).status).toBe(403);

    await setActivePhase('phase2_5');
    const res = await request(app).get('/biribi-lockers');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<meta name="robots" content="noindex" />');
  });

  it('keeps the Five Finger Wheel open', async () => {
    expect((await request(app).get('/mltk-five-finger-wheel')).status).toBe(200);
  });
});
