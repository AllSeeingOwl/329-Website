const request = require('supertest');
const http = require('http');
const fs = require('fs');
const path = require('path');

// A stand-in for the private bucket: signed links point at a local server that answers ranges.
const mockStore = new Map();
let mockOrigin = '';
let mockDown = false;
const mockError = (code) => Object.assign(new Error(code), { code, isBlobError: true });
jest.mock('@upstash/blob', () => {
  class Bucket {
    constructor({ token }) {
      if (!token) throw new TypeError('no token');
    }
    async info(key) {
      if (mockDown) throw mockError('request_failed');
      if (!mockStore.has(key)) throw mockError('not_found');
      return { path: key, size: mockStore.get(key).length, uploadedAt: new Date(0), etag: 'e' };
    }
    async signedReadUrl(key) {
      if (mockDown) throw mockError('request_failed');
      return { url: `${mockOrigin}/${key}?signature=secret`, expiresAt: new Date() };
    }
    async put(key, body) {
      if (mockDown) throw mockError('request_failed');
      mockStore.set(key, Buffer.from(body));
    }
    async del(key) {
      if (mockDown) throw mockError('request_failed');
      mockStore.delete(key);
    }
  }
  return { Bucket, BlobError: { is: (e) => Boolean(e && e.isBlobError) } };
});

const PDF = Buffer.from('%PDF-1.4 fake finished art');
const LAYOUTS = 'VIRTUE_VILLAGE_LAYOUTS.pdf';
const RADIO = '104_9_PIRATE_INTERCEPT.mp3';
const ADMIN_URL = '/api/admin/zine-files';

describe('zine files in private storage', () => {
  const originalEnv = { ...process.env };
  let app;
  let storage;
  let auth;

  const load = async (env = { UPSTASH_BLOB_TOKEN: 'fake-token' }) => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      ADMIN_PASSWORD: 'admin_test_password',
      AUTH_PASSWORD: '0408-1998-XXXX',
      ...env,
    };
    if (!env.UPSTASH_BLOB_TOKEN) delete process.env.UPSTASH_BLOB_TOKEN;
    app = require('./server');
    const login = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' });
    auth = { Authorization: `Bearer ${login.body.token}` };
  };

  const zineCookie = async () => {
    const res = await request(app).post('/api/verify').send({ code: '0408-1998-XXXX' });
    return res.headers['set-cookie'].find((c) => c.startsWith('zine_access=')).split(';')[0];
  };

  const upload = (file, body) =>
    request(app)
      .put(`${ADMIN_URL}/${file}`)
      .set(auth)
      .set('Content-Type', 'application/octet-stream')
      .send(body);

  beforeAll(async () => {
    storage = http.createServer((req, res) => {
      const body = mockStore.get(req.url.split('?')[0].slice(1));
      if (!body) return res.writeHead(404).end();
      const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
      if (!range) return res.writeHead(200, { 'content-length': body.length }).end(body);
      const part = body.subarray(Number(range[1]), Number(range[2]) + 1);
      res.writeHead(206, {
        'content-length': part.length,
        'content-range': `bytes ${range[1]}-${range[2]}/${body.length}`,
      });
      return res.end(part);
    });
    await new Promise((resolve) => storage.listen(0, '127.0.0.1', resolve));
    mockOrigin = `http://127.0.0.1:${storage.address().port}`;
  });

  afterAll(async () => {
    process.env = originalEnv;
    await new Promise((resolve) => storage.close(resolve));
  });

  beforeEach(async () => {
    mockStore.clear();
    mockDown = false;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await load();
  });

  afterEach(() => jest.restoreAllMocks());

  it('keeps every zine download out of the public folder and the repository', () => {
    const { ZINE_FILES } = require('./src/zineFiles');
    expect(ZINE_FILES).toHaveLength(4);
    for (const { file } of ZINE_FILES) {
      expect(fs.existsSync(path.join(__dirname, 'public', file))).toBe(false);
    }
  });

  it('gives a stored file to a verified reader without revealing the storage link', async () => {
    mockStore.set(`zine/${LAYOUTS}`, PDF);
    const res = await request(app)
      .get(`/${LAYOUTS}`)
      .set('Cookie', await zineCookie())
      .buffer(true)
      .expect(200);
    expect(Buffer.from(res.body).equals(PDF)).toBe(true);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-length']).toBe(String(PDF.length));
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(JSON.stringify(res.headers)).not.toContain('signature');
  });

  it('answers HEAD and range requests, which audio players need', async () => {
    mockStore.set(`zine/${LAYOUTS}`, PDF);
    const cookie = await zineCookie();
    const head = await request(app).head(`/${LAYOUTS}`).set('Cookie', cookie).expect(200);
    expect(head.headers['content-length']).toBe(String(PDF.length));
    expect(head.headers['accept-ranges']).toBe('bytes');
    const part = await request(app)
      .get(`/${LAYOUTS}`)
      .set('Cookie', cookie)
      .set('Range', 'bytes=0-4')
      .buffer(true)
      .expect(206);
    expect(Buffer.from(part.body).toString()).toBe('%PDF-');
    expect(part.headers['content-range']).toBe(`bytes 0-4/${PDF.length}`);
  });

  it('still refuses readers without the serial and files held back by the phase', async () => {
    mockStore.set(`zine/${LAYOUTS}`, PDF);
    mockStore.set(`zine/${RADIO}`, Buffer.from('ID3fake'));
    const res = await request(app).get(`/${LAYOUTS}`).expect(302);
    expect(res.headers.location).toBe('/system-override');
    await request(app).get(`/x%2f..%2f${LAYOUTS}`).expect(302);
    await request(app)
      .get(`/${RADIO}`)
      .set('Cookie', await zineCookie())
      .expect(403);
    await request(app).get(`/${RADIO}`).set(auth).expect(200);
  });

  it.each([
    ['the file is missing', () => {}],
    ['storage is down', () => (mockDown = true)],
    ['storage is not connected', () => load({})],
  ])('shows the in-universe pending page when %s', async (_name, arrange) => {
    await arrange();
    const res = await request(app)
      .get(`/${LAYOUTS}`)
      .set('Cookie', await zineCookie())
      .expect(503);
    expect(res.text).toContain('Transmission pending');
  });

  it('lets only an admin list, upload and remove files', async () => {
    await request(app).get(ADMIN_URL).expect(401);
    await request(app).put(`${ADMIN_URL}/${LAYOUTS}`).send('x').expect(401);
    await request(app).delete(`${ADMIN_URL}/${LAYOUTS}`).expect(401);

    await upload(LAYOUTS, PDF).expect(200);
    expect(mockStore.get(`zine/${LAYOUTS}`).equals(PDF)).toBe(true);
    const list = await request(app).get(ADMIN_URL).set(auth).expect(200);
    expect(list.body.connected).toBe(true);
    const row = list.body.files.find((f) => f.file === LAYOUTS);
    expect(row).toMatchObject({ stored: true, bytes: PDF.length });
    expect(list.body.files.filter((f) => f.stored)).toHaveLength(1);

    await request(app).delete(`${ADMIN_URL}/${LAYOUTS}`).set(auth).expect(200);
    expect(mockStore.size).toBe(0);
  });

  it('refuses unknown names, empty files and the wrong kind of file', async () => {
    await upload('OTHER.pdf', PDF).expect(404);
    await upload(LAYOUTS, Buffer.alloc(0)).expect(400);
    await upload(LAYOUTS, Buffer.from('<html>not a pdf</html>')).expect(400);
    await upload(RADIO, PDF).expect(400);
    await upload(RADIO, Buffer.from([0xff, 0xfb, 0x90, 0])).expect(200);
    expect([...mockStore.keys()]).toEqual([`zine/${RADIO}`]);
  });

  it('refuses a file over the limit', async () => {
    const { ZINE_FILE_MAX_BYTES } = require('./src/zineFiles');
    const res = await upload(LAYOUTS, Buffer.alloc(ZINE_FILE_MAX_BYTES + 1)).expect(413);
    expect(res.body.message).toMatch(/50 MB/);
    expect(mockStore.size).toBe(0);
  });

  it('tells the admin when storage is down or not connected', async () => {
    mockDown = true;
    await request(app).get(ADMIN_URL).set(auth).expect(503);
    await upload(LAYOUTS, PDF).expect(503);
    await request(app).delete(`${ADMIN_URL}/${LAYOUTS}`).set(auth).expect(503);
    mockDown = false;
    await load({});
    const list = await request(app).get(ADMIN_URL).set(auth).expect(200);
    expect(list.body.connected).toBe(false);
    const res = await upload(LAYOUTS, PDF).expect(503);
    expect(res.body.message).toMatch(/UPSTASH_BLOB_TOKEN/);
  });
});
