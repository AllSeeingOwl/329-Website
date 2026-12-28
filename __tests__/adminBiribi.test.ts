/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import request from 'supertest';
import app from '../server';
import { createAdminSession, deriveCsrfToken } from '../src/middleware/adminAuth';
import * as parcels from '../src/biribiParcels';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

const BASE = '/api/admin/biribi-parcels';

const fake = {
  hub: 7,
  door: '00',
  sender: 'Fake Sender',
  title: 'Fake Title',
  text: 'Fake parcel text.\nSecond fake line.',
  active: true,
};

describe('admin Biribi parcel endpoints', () => {
  let token: string;
  let auth: Record<string, string>;

  const create = (body: object = fake) => request(app).post(BASE).set(auth).send(body);
  const list = async () => (await request(app).get(BASE).set(auth)).body.parcels;

  beforeEach(async () => {
    parcels.resetBiribiParcels();
    token = (await createAdminSession('127.0.0.1'))?.token || '';
    auth = { Authorization: `Bearer ${token}` };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const send = (method: string, url: string) => (request(app) as any)[method](url);
  const writes = [
    ['post', BASE],
    ['put', `${BASE}/7-00`],
    ['delete', `${BASE}/7-00`],
  ];

  it('refuses every endpoint without a session', async () => {
    for (const [method, url] of [['get', BASE], ...writes]) {
      const res = await send(method, url).send(fake);
      expect(res.status).toBe(401);
    }
    expect(await parcels.listParcels()).toEqual([]);
  });

  it('refuses a cookie-only write without the CSRF token', async () => {
    await parcels.createParcel(fake);
    for (const [method, url] of writes) {
      const res = await send(method, url)
        .set('Cookie', `admin_session=${token}`)
        .send({ ...fake, hub: 8 });
      expect(res.status).toBe(403);
    }
    expect((await parcels.listParcels()).map((p) => p.id)).toEqual(['7-00']);
  });

  it('accepts a cookie write that carries the CSRF token', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Cookie', `admin_session=${token}`)
      .set('X-CSRF-Token', deriveCsrfToken(token))
      .send(fake);
    expect(res.status).toBe(201);
  });

  it('creates a parcel and lists it unopened', async () => {
    const res = await create({ ...fake, hub: ' 007 ', extra: 'dropped' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ success: true, id: '7-00' });
    expect(await list()).toEqual([{ ...fake, id: '7-00', opens: 0 }]);
  });

  it('answers 400 for an invalid parcel on create and update', async () => {
    const bad = await create({ ...fake, hub: 381 });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toContain('1 to 380');

    await create();
    const badUpdate = await request(app)
      .put(`${BASE}/7-00`)
      .set(auth)
      .send({ ...fake, title: '   ' });
    expect(badUpdate.status).toBe(400);
    expect((await list())[0].title).toBe('Fake Title');
  });

  it('answers 409 when the address is taken, on create and on a move', async () => {
    await create();
    const again = await create();
    expect(again.status).toBe(409);
    expect(again.body.message).toContain('already has a parcel');

    await create({ ...fake, door: '0' });
    const move = await request(app).put(`${BASE}/7-0`).set(auth).send(fake);
    expect(move.status).toBe(409);
    expect(move.body.message).toContain('already has a parcel');
    expect((await list()).map((p: any) => p.id)).toEqual(['7-00', '7-0']);
  });

  it('answers 409 with its own message when every space is used', async () => {
    for (let hub = 1; hub <= 200; hub++) await parcels.createParcel({ ...fake, hub });
    const res = await create({ ...fake, hub: 201 });
    expect(res.status).toBe(409);
    expect(res.body.message).toContain('Delete a parcel');
    expect(res.body.message).not.toContain('already has a parcel');
  });

  it('updates, moves and deletes a parcel', async () => {
    await create();
    const moved = await request(app)
      .put(`${BASE}/7-00`)
      .set(auth)
      .send({ ...fake, hub: 9, active: false });
    expect(moved.status).toBe(200);
    expect(moved.body).toEqual({ success: true, id: '9-00' });
    expect(await list()).toEqual([{ ...fake, hub: 9, active: false, id: '9-00', opens: 0 }]);

    const deleted = await request(app).delete(`${BASE}/9-00`).set(auth);
    expect(deleted.status).toBe(200);
    expect(await list()).toEqual([]);
  });

  it('answers 404 for a missing parcel', async () => {
    const put = await request(app).put(`${BASE}/5-5`).set(auth).send(fake);
    const del = await request(app).delete(`${BASE}/5-5`).set(auth);
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
  });

  it('answers 503 on storage failure and logs only the error name', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const boom = new TypeError('Fake Title 7-00 leaked');
    jest.spyOn(parcels, 'listParcels').mockRejectedValue(boom);
    jest.spyOn(parcels, 'createParcel').mockRejectedValue(boom);
    jest.spyOn(parcels, 'updateParcel').mockRejectedValue(boom);
    jest.spyOn(parcels, 'deleteParcel').mockRejectedValue(boom);

    const responses = [
      await request(app).get(BASE).set(auth),
      await create(),
      await request(app).put(`${BASE}/7-00`).set(auth).send(fake),
      await request(app).delete(`${BASE}/7-00`).set(auth),
    ];

    for (const res of responses) {
      expect(res.status).toBe(503);
      expect(res.body.message).toMatch(/try again/i);
    }
    for (const res of responses.slice(1)) {
      expect(res.body.message).toMatch(/check .*first, then try again if the change is missing/);
    }
    expect(error.mock.calls).toEqual(
      Array(4).fill([expect.stringContaining('Biribi'), 'TypeError'])
    );
  });

  it('records ids in the audit trail, never titles or text', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    await create();
    await request(app)
      .put(`${BASE}/7-00`)
      .set(auth)
      .send({ ...fake, hub: 9 });
    await request(app).delete(`${BASE}/9-00`).set(auth);

    const res = await request(app).get('/api/admin/audit-logs').set(auth);
    const entries = res.body.logs.filter((e: any) => e.action.includes('BIRIBI')).slice(0, 3);
    expect(entries.map((e: any) => [e.action, e.phaseId, e.details])).toEqual([
      ['DELETE_BIRIBI_PARCEL', '9-00', {}],
      ['UPDATE_BIRIBI_PARCEL', '7-00', { movedTo: '9-00' }],
      ['CREATE_BIRIBI_PARCEL', '7-00', {}],
    ]);
    const written = JSON.stringify([res.body.logs, log.mock.calls]);
    expect(written).not.toContain('Fake Title');
    expect(written).not.toContain('Fake parcel text');
    expect(written).not.toContain('Fake Sender');
  });
});
