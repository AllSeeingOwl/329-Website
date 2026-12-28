const http = require('http');

// Different spellings of one path. express.static resolves them all to the same file, so every
// lock has to recognise them all. Sent with raw http because supertest tidies some of them up.
const spellings = (name) => [
  `/${name}`,
  `//${name}`,
  `/./${name}`,
  `/x/../${name}`,
  `/%2e%2f${name}`,
  `/x%2f..%2f${name}`,
  `/x/%2e%2e/${name}`,
  `/%2f${name}`,
  `/admin/../${name}`,
  `/admin%2f..%2f${name}`,
  `/${name.replace('_', '%5f').replace('-', '%2d')}`,
];

describe('page locks recognise every spelling of a path', () => {
  const originalEnv = { ...process.env };
  let server;

  const start = async (env = {}) => {
    jest.resetModules();
    process.env = { ...originalEnv, ADMIN_PASSWORD: 'admin_test_password', ...env };
    const app = require('./server');
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  };

  const get = (path) =>
    new Promise((resolve, reject) => {
      http
        .get({ host: '127.0.0.1', port: server.address().port, path, agent: false }, (res) => {
          let text = '';
          res.on('data', (chunk) => (text += chunk));
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
        })
        .on('error', reject);
    });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    process.env = { ...originalEnv };
  });

  it('refuses a held-back page', async () => {
    await start();
    for (const path of spellings('mltk-five-finger-wheel')) {
      const res = await get(path);
      expect([path, res.status]).toEqual([path, 403]);
      expect(res.text).toContain('HELD BACK MODULE');
    }
  });

  it('never serves a held-back page with a trailing slash', async () => {
    await start();
    const res = await get('/mltk-five-finger-wheel/');
    expect(res.status).not.toBe(200);
  });

  it('sends readers without the zine serial away from a download', async () => {
    await start();
    for (const path of spellings('UNCUT_PUZZLE.pdf')) {
      const res = await get(path);
      expect([path, res.status, res.headers.location]).toEqual([path, 302, '/system-override']);
    }
  });

  it('keeps pages closed during MLTK maintenance', async () => {
    await start({ MLTK_MAINTENANCE_MODE: 'true' });
    for (const path of spellings('system-override')) {
      expect([path, (await get(path)).status]).toEqual([path, 503]);
    }
  });

  it('keeps pages closed during an emergency lockdown', async () => {
    await start({ EMERGENCY_LOCKDOWN: 'true' });
    for (const path of spellings('system-override')) {
      expect([path, (await get(path)).status]).toEqual([path, 503]);
    }
  });

  it('still serves released pages and the admin panel', async () => {
    await start({ EMERGENCY_LOCKDOWN: 'true' });
    expect((await get('/admin/')).status).toBe(200);
    await new Promise((resolve) => server.close(resolve));
    await start();
    expect((await get('/system-override')).status).toBe(200);
    expect((await get('/104.9-global-directives')).status).toBe(200);
  });

  it('rejects a malformed path', async () => {
    await start();
    expect((await get('/%E0%A4%A')).status).toBe(400);
  });
});
