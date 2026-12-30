const request = require('supertest');

// The storage service itself is covered by zine_files.test.js; here files are kept in a map.
const mockStore = new Map();
let mockDown = false;
jest.mock('./src/fileStorage', () => {
  const guard = () => {
    if (mockDown) throw new Error('storage down');
  };
  return {
    ...jest.requireActual('./src/fileStorage'),
    isStorageConnected: () => true,
    saveStoredFile: async (file, body) => {
      guard();
      mockStore.set(file.key, body);
    },
    deleteStoredFile: async (file) => {
      guard();
      mockStore.delete(file.key);
    },
    sendStoredFile: async (file, _req, res) => {
      if (mockDown || !mockStore.has(file.key)) return false;
      res.set('Content-Type', file.contentType).end(mockStore.get(file.key));
      return true;
    },
  };
});

const ADMIN_URL = '/api/admin/extra-files';
const PDF = Buffer.from('%PDF-1.4 fake');
const details = {
  title: 'Fake Map',
  phase: 'phase1',
  access: 'zine',
  listed: true,
  active: true,
};

describe('files added from the admin panel', () => {
  const originalEnv = { ...process.env };
  let app;
  let auth;
  let db;
  let extraFiles;

  beforeAll(async () => {
    process.env.ADMIN_PASSWORD = 'admin_test_password';
    process.env.AUTH_PASSWORD = '0408-1998-XXXX';
    app = require('./server');
    db = require('./db');
    extraFiles = require('./src/extraFiles');
    const login = await request(app)
      .post('/api/admin/verify')
      .send({ password: 'admin_test_password' });
    auth = { Authorization: `Bearer ${login.body.token}` };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  beforeEach(async () => {
    mockStore.clear();
    mockDown = false;
    extraFiles.resetExtraFiles();
    await db.setActivePhase('phase1');
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  const create = (body = {}) =>
    request(app)
      .post(ADMIN_URL)
      .set(auth)
      .send({ name: 'fake-map.pdf', ...details, ...body });
  const upload = (name, body = PDF) =>
    request(app)
      .put(`${ADMIN_URL}/${name}/content`)
      .set(auth)
      .set('Content-Type', 'application/octet-stream')
      .send(body);
  const add = async (body = {}) => {
    const res = await create(body).expect(201);
    await upload(res.body.name).expect(200);
  };
  let cookie;
  const zineCookie = async () => {
    if (!cookie) {
      const res = await request(app).post('/api/verify').send({ code: '0408-1998-XXXX' });
      cookie = res.headers['set-cookie'].find((c) => c.startsWith('zine_access=')).split(';')[0];
    }
    return cookie;
  };
  const open = async (url = '/files/fake-map.pdf') =>
    request(app)
      .get(url)
      .set('Cookie', await zineCookie());

  it('opens for a reader with the serial, in any letter case', async () => {
    await add();
    const res = await open();
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect((await open('/files/Fake-Map.PDF')).status).toBe(200);
  });

  it('sends readers without the serial to the password page, unless anyone may open it', async () => {
    await add();
    const res = await request(app).get('/files/fake-map.pdf').expect(302);
    expect(res.headers.location).toBe('/system-override');
    await add({ name: 'open-map.pdf', access: 'anyone' });
    await request(app).get('/files/open-map.pdf').expect(200);
  });

  it('answers the same for files that are off, too early or not there', async () => {
    await add({ name: 'off.pdf', active: false });
    await add({ name: 'early.pdf', phase: 'phase2', access: 'anyone' });
    const missing = await open('/files/nothing.pdf');
    expect(missing.status).toBe(403);
    for (const url of ['/files/off.pdf', '/files/early.pdf', '/x/..%2ffiles/early.pdf']) {
      const res = await open(url);
      expect(res.status).toBe(403);
      expect(res.text).toBe(missing.text);
    }
    // The admin can check them first.
    await request(app).get('/files/off.pdf').set(auth).expect(200);
    await request(app).get('/files/early.pdf').set(auth).expect(200);
  });

  it('opens when its phase arrives and stays open afterwards', async () => {
    await add({ phase: 'phase1_5_email2' });
    const seen = [];
    for (const { id } of db.MLTK_PHASES) {
      await db.setActivePhase(id);
      seen.push((await open()).status);
    }
    expect(seen).toEqual([403, 403, 200, 200, 200]);
  });

  it('lists only what this reader can open now', async () => {
    await add();
    await add({ name: 'public.pdf', title: 'Public', access: 'anyone' });
    await add({ name: 'secret.pdf', listed: false });
    await add({ name: 'off.pdf', active: false });
    await add({ name: 'early.pdf', phase: 'phase2' });
    await create({ name: 'no-file-yet.pdf' }).expect(201);

    const anyone = await request(app).get('/api/downloads').expect(200);
    expect(anyone.body.files).toEqual([
      { title: 'Public', name: 'public.pdf', url: '/files/public.pdf' },
    ]);
    const reader = await open('/api/downloads');
    expect(reader.body.files.map((f) => f.name)).toEqual(['fake-map.pdf', 'public.pdf']);
  });

  it('shows the pending page when storage or the file is unavailable', async () => {
    await create().expect(201);
    expect((await open()).status).toBe(503);
    await upload('fake-map.pdf').expect(200);
    mockDown = true;
    const res = await open();
    expect(res.status).toBe(503);
    expect(res.text).toContain('Transmission pending');
  });

  it('keeps every admin action behind the login', async () => {
    const url = `${ADMIN_URL}/fake-map.pdf`;
    await request(app).get(ADMIN_URL).expect(401);
    await request(app).post(ADMIN_URL).send(details).expect(401);
    await request(app).put(url).send(details).expect(401);
    await request(app).put(`${url}/content`).send('x').expect(401);
    await request(app).delete(url).expect(401);
  });

  it.each([
    [{ name: 'page.html' }],
    [{ name: 'art.svg' }],
    [{ name: '../zine.pdf' }],
    [{ name: 'Big Map.pdf' }],
    [{ name: 'x.constructor' }],
    [{ title: ' ' }],
    [{ title: 'a'.repeat(81) }],
    [{ phase: 'phase99' }],
    [{ access: 'nobody' }],
    [{ active: 'yes' }],
  ])('refuses bad details %j', async (body) => {
    await create(body).expect(400);
  });

  it('refuses a second file at the same address, and a file of the wrong kind', async () => {
    await add();
    await create().expect(409);
    await upload('fake-map.pdf', Buffer.from('<html>')).expect(400);
    await upload('unknown.pdf').expect(404);
    expect(mockStore.get('files/fake-map.pdf').equals(PDF)).toBe(true);
  });

  it('edits details without touching the address or the file', async () => {
    await add();
    await request(app)
      .put(`${ADMIN_URL}/fake-map.pdf`)
      .set(auth)
      .send({ ...details, title: 'New', name: 'other.pdf' })
      .expect(200);
    const list = await request(app).get(ADMIN_URL).set(auth).expect(200);
    expect(list.body.files).toHaveLength(1);
    expect(list.body.files[0]).toMatchObject({
      name: 'fake-map.pdf',
      title: 'New',
      bytes: PDF.length,
    });
    await request(app).put(`${ADMIN_URL}/gone.pdf`).set(auth).send(details).expect(404);
  });

  it('deletes the file and its entry, keeping the entry if storage fails', async () => {
    await add();
    const remove = () => request(app).delete(`${ADMIN_URL}/fake-map.pdf`).set(auth);
    mockDown = true;
    await remove().expect(503);
    expect(await extraFiles.listExtraFiles()).toHaveLength(1);
    mockDown = false;
    await remove().expect(200);
    expect(mockStore.size).toBe(0);
    expect((await open()).status).toBe(403);
    await remove().expect(404);
  });

  it.each([
    ['png', [0x89, 0x50, 0x4e, 0x47]],
    ['jpg', [0xff, 0xd8, 0xff, 0xe0]],
    ['webp', [...Buffer.from('RIFF0000WEBP')]],
    ['wav', [...Buffer.from('RIFF0000WAVE')]],
    ['m4a', [...Buffer.from('0000ftypM4A ')]],
    ['mp4', [...Buffer.from('0000ftypisom')]],
    ['zip', [0x50, 0x4b, 3, 4]],
    ['mp3', [...Buffer.from('ID3')]],
  ])('accepts a real %s and refuses a PDF in its place', async (ext, bytes) => {
    await create({ name: `fake.${ext}` }).expect(201);
    await upload(`fake.${ext}`).expect(400);
    await upload(`fake.${ext}`, Buffer.from(bytes)).expect(200);
  });
});
