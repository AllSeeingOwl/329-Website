const request = require('supertest');

describe('Surveillance Dashboard Config API Tests', () => {
  let app;
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.resetModules();
    process.env.ADMIN_PASSWORD = 'admin_test_password';
  });

  afterEach(() => {
    Object.keys(process.env).forEach((key) => {
      if (!(key in originalEnv)) {
        delete process.env[key];
      }
    });
    Object.assign(process.env, originalEnv);
  });

  it('GET /api/dashboard-config returns all 13 modules', async () => {
    app = require('./server');
    const response = await request(app).get('/api/dashboard-config').expect(200);

    expect(response.body).toHaveProperty('activePhaseId');
    expect(response.body).toHaveProperty('config');
    expect(Array.isArray(response.body.config)).toBe(true);
    expect(response.body.config.length).toBe(13);
  });

  it('POST /api/admin/dashboard-config allows updating module status', async () => {
    app = require('./server');
    const authRes = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' })
      .expect(200);

    const token = authRes.body.token;

    // Update PORTAL: RADIO to active
    await request(app)
      .post('/api/admin/dashboard-config')
      .set('Authorization', `Bearer ${token}`)
      .send({ id: 'PORTAL: RADIO', status: 'active' })
      .expect(200);

    const checkRes = await request(app).get('/api/dashboard-config').expect(200);
    const radioItem = checkRes.body.config.find((item) => item.id === 'PORTAL: RADIO');
    expect(radioItem).toBeDefined();
    expect(radioItem.status).toBe('active');

    // Update PORTAL: RADIO to offline
    await request(app)
      .post('/api/admin/dashboard-config')
      .set('Authorization', `Bearer ${token}`)
      .send({ id: 'PORTAL: RADIO', status: 'offline' })
      .expect(200);

    const checkRes2 = await request(app).get('/api/dashboard-config').expect(200);
    const radioItem2 = checkRes2.body.config.find((item) => item.id === 'PORTAL: RADIO');
    expect(radioItem2.status).toBe('offline');
  });

  it('POST /api/admin/dashboard-config/all updates all modules status', async () => {
    app = require('./server');
    const authRes = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' })
      .expect(200);

    const token = authRes.body.token;

    // Set all to offline
    await request(app)
      .post('/api/admin/dashboard-config/all')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'offline' })
      .expect(200);

    const checkRes = await request(app).get('/api/dashboard-config').expect(200);
    expect(checkRes.body.config.every((item) => item.status === 'offline')).toBe(true);

    // Set all to active
    await request(app)
      .post('/api/admin/dashboard-config/all')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'active' })
      .expect(200);

    const checkRes2 = await request(app).get('/api/dashboard-config').expect(200);
    expect(checkRes2.body.config.every((item) => item.status === 'active')).toBe(true);
  });

  it('rejects invalid module id or status on POST /api/admin/dashboard-config', async () => {
    app = require('./server');
    const authRes = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' })
      .expect(200);

    const token = authRes.body.token;

    // Invalid status string
    const resInvalidStatus = await request(app)
      .post('/api/admin/dashboard-config')
      .set('Authorization', `Bearer ${token}`)
      .send({ id: 'PORTAL: RADIO', status: 'invalid_status' })
      .expect(400);

    expect(resInvalidStatus.body.success).toBe(false);

    // Non-existent module ID
    const resNonExistent = await request(app)
      .post('/api/admin/dashboard-config')
      .set('Authorization', `Bearer ${token}`)
      .send({ id: 'NON_EXISTENT_MODULE_ID', status: 'active' })
      .expect(400);

    expect(resNonExistent.body.success).toBe(false);
  });

  it('rejects invalid status on POST /api/admin/dashboard-config/all', async () => {
    app = require('./server');
    const authRes = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' })
      .expect(200);

    const token = authRes.body.token;

    const res = await request(app)
      .post('/api/admin/dashboard-config/all')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'malicious_status' })
      .expect(400);

    expect(res.body.success).toBe(false);
  });

  it('phase change synchronizes module active and locked statuses', async () => {
    app = require('./server');
    const authRes = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' })
      .expect(200);

    const token = authRes.body.token;

    // Set phase to phase1
    await request(app)
      .post('/api/admin/phases/set')
      .set('Authorization', `Bearer ${token}`)
      .send({ phaseId: 'phase1' })
      .expect(200);

    const p1Res = await request(app).get('/api/dashboard-config').expect(200);
    // Ollie's scanner is live from Phase 1 (players tune it to the Uncut Puzzle code).
    const radioInP1 = p1Res.body.config.find((i) => i.link === 'ollies-radio-scanner.html');
    expect(radioInP1.status).toBe('active');
    const novaInP1 = p1Res.body.config.find((i) => i.link === 'nova-classified-archive.html');
    expect(novaInP1.status).toBe('locked');

    // Set phase to phase1_5_email2 (which unlocks the Nova archive)
    await request(app)
      .post('/api/admin/phases/set')
      .set('Authorization', `Bearer ${token}`)
      .send({ phaseId: 'phase1_5_email2' })
      .expect(200);

    const p15Res = await request(app).get('/api/dashboard-config').expect(200);
    const novaInP15 = p15Res.body.config.find((i) => i.link === 'nova-classified-archive.html');
    expect(novaInP15.status).toBe('active');
  });
});

describe('public pages do not give away the zine serial', () => {
  it('the ARG progress tracker does not print the Field Guide serial', () => {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(
      path.join(__dirname, 'public', 'arg-progress-dashboard.html'),
      'utf8'
    );
    expect(html).not.toMatch(/0408-1998-XXXX/);
  });
});

describe('ARG progress tracker', () => {
  it('every milestone flag the tracker reads is recorded by some page', () => {
    const fs = require('fs');
    const path = require('path');
    const publicDir = path.join(__dirname, 'public');
    const tracker = fs.readFileSync(path.join(publicDir, 'arg-progress-dashboard.html'), 'utf8');
    const keys = [...tracker.matchAll(/localStorage\.getItem\('([a-z_]+)'\)/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThanOrEqual(5);

    const sources = fs
      .readdirSync(publicDir)
      .filter((f) => /\.(html|js)$/.test(f) && f !== 'arg-progress-dashboard.html')
      .map((f) => fs.readFileSync(path.join(publicDir, f), 'utf8'))
      .join('\n');

    keys.forEach((key) => {
      const recorded =
        sources.includes(`localStorage.setItem('${key}', 'true')`) ||
        sources.includes(`markArgProgress('${key}')`);
      expect({ key, recorded }).toEqual({ key, recorded: true });
    });
  });
});
