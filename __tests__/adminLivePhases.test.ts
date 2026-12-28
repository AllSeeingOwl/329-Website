/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import request from 'supertest';
import app from '../server';
import { setActivePhase, MLTK_PHASES } from '../db';
import { createAdminSession } from '../src/middleware/adminAuth';
import { resetInMemConfig } from '../src/routes/admin';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

describe('GET /api/admin/live-phases', () => {
  let token: string;

  beforeEach(async () => {
    resetInMemConfig();
    await setActivePhase('phase2');
    token = (await createAdminSession('127.0.0.1'))?.token || '';
  });

  afterEach(async () => {
    resetInMemConfig();
    await setActivePhase('phase1');
  });

  it('rejects a request without an admin session', async () => {
    const res = await request(app).get('/api/admin/live-phases');
    expect(res.status).toBe(401);
  });

  it('returns the live phase while maintenance mode takes the public endpoint down', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const toggle = await request(app)
      .post('/api/admin/maintenance/toggle')
      .set(auth)
      .send({ enabled: true });
    expect(toggle.status).toBe(200);
    expect((await request(app).get('/api/phases')).status).toBe(503);

    const res = await request(app).get('/api/admin/live-phases').set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      activePhaseId: 'phase2',
      phases: MLTK_PHASES.map(({ id, name, activeModules, heldBackModules }) => ({
        id,
        name,
        activeModules,
        heldBackModules,
      })),
    });
  });
});
