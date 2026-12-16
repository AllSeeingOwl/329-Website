/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import request from 'supertest';
import app from '../server';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

/**
 * The studio-built reference guides are admin-only: never served from public/, downloadable
 * only with an admin session, and saved under a REFERENCE_GUIDE_ name.
 */
describe('Admin reference guides (/api/admin/reference-guides)', () => {
  let sessionCookie: string;

  beforeAll(async () => {
    const authRes = await request(app)
      .post('/api/admin/authenticate')
      .send({ password: process.env.ADMIN_PASSWORD || 'admin' });
    expect(authRes.status).toBe(200);
    const cookies = authRes.headers['set-cookie'] as unknown as string[] | string;
    sessionCookie = Array.isArray(cookies) ? cookies[0] : cookies;
  });

  it('rejects requests without an admin session', async () => {
    await request(app).get('/api/admin/reference-guides').expect(401);
    await request(app).get('/api/admin/reference-guides/UNCUT_PUZZLE.pdf').expect(401);
  });

  it('lists the three guides as built', async () => {
    const res = await request(app)
      .get('/api/admin/reference-guides')
      .set('Cookie', sessionCookie)
      .expect(200);
    const files = res.body.guides.map((g: any) => g.file);
    expect(files).toEqual([
      'UNCUT_PUZZLE.pdf',
      'VIRTUE_VILLAGE_LAYOUTS.pdf',
      'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    ]);
    res.body.guides.forEach((g: any) => {
      expect(g.available).toBe(true);
      expect(g.bytes).toBeGreaterThan(100 * 1024);
    });
  });

  it('downloads a guide under a REFERENCE_GUIDE_ file name', async () => {
    const res = await request(app)
      .get('/api/admin/reference-guides/UNCUT_PUZZLE.pdf')
      .set('Cookie', sessionCookie)
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(res.headers['content-disposition']).toContain('REFERENCE_GUIDE_UNCUT_PUZZLE.pdf');
    expect(res.headers['cache-control']).toBe('no-store');
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuses any file that is not one of the three guides', async () => {
    for (const file of ['..%2F..%2Fpackage.json', 'secrets.txt', 'index.html']) {
      await request(app)
        .get(`/api/admin/reference-guides/${file}`)
        .set('Cookie', sessionCookie)
        .expect(404);
    }
  });

  it('is never reachable from the public static folder', async () => {
    await request(app).get('/private/reference-guides/UNCUT_PUZZLE.pdf').expect(404);
    await request(app).get('/reference-guides/UNCUT_PUZZLE.pdf').expect(404);
  });
});
