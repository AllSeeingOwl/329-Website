const request = require('supertest');

/**
 * Ollie's radio scanner: the Uncut Puzzle code entered as a frequency (src/radioUnlock.ts), and the
 * early Phase 1.5 access it grants (src/phaseAccess.ts).
 */
describe('Radio scanner unlock (/api/radio/tune)', () => {
  let app;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    process.env.ADMIN_PASSWORD = 'admin_test_password';
    process.env.AUTH_PASSWORD = '0408-1998-XXXX';
    delete process.env.RADIO_UNLOCK_CODE;
    delete process.env.MAILERLITE_API_KEY;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    app = require('./server');
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  const cookieFrom = (res, name) => {
    const cookies = res.headers['set-cookie'] || [];
    const cookie = cookies.find((c) => c.startsWith(name + '='));
    return cookie ? cookie.split(';')[0] : undefined;
  };

  const zineCookie = async () => {
    const res = await request(app).post('/api/verify').send({ code: '0408-1998-XXXX' });
    expect(res.body.success).toBe(true);
    return cookieFrom(res, 'zine_access');
  };

  const tune = (frequency, cookie) => {
    const req = request(app).post('/api/radio/tune').send({ frequency });
    return cookie ? req.set('Cookie', cookie) : req;
  };

  it('opens the scanner page to everyone in Phase 1', async () => {
    await request(app).get('/ollies-radio-scanner').expect(200);
  });

  it('keeps the code and the broadcast out of the page script', async () => {
    const res = await request(app).get('/radio_scanner_utils.js').expect(200);
    expect(res.text).not.toMatch(/1049|104\.9/);
    expect(res.text).not.toContain('FOUR CORNERS RADIO TRANSMISSION');
  });

  it('refuses readers without a receiver licence (zine cookie)', async () => {
    const res = await tune('104.9').expect(403);
    expect(res.body).toEqual({ status: 'no_licence' });
    expect(cookieFrom(res, 'relay_clearance')).toBeUndefined();
  });

  it('returns static for any other frequency and sets nothing', async () => {
    const cookie = await zineCookie();
    for (const frequency of ['104.8', '88.0', '1050', 'abcd', '', '104.99']) {
      const res = await tune(frequency, cookie).expect(200);
      expect(res.body).toEqual({ status: 'static' });
      expect(cookieFrom(res, 'relay_clearance')).toBeUndefined();
    }
  });

  it('locks in at the code and grants the relay clearance', async () => {
    const cookie = await zineCookie();
    const res = await tune('104.9', cookie).expect(200);
    expect(res.body.status).toBe('locked_in');
    expect(res.body.transcript).toContain('FOUR CORNERS RADIO TRANSMISSION');
    expect(res.body.audioUrl).toBe('/104_9_PIRATE_INTERCEPT.mp3');

    const raw = res.headers['set-cookie'].find((c) => c.startsWith('relay_clearance='));
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
  });

  it('accepts the code typed as four digits', async () => {
    const cookie = await zineCookie();
    const res = await tune('1049', cookie).expect(200);
    expect(res.body.status).toBe('locked_in');
  });

  it('uses RADIO_UNLOCK_CODE when the dial can reach it', async () => {
    jest.resetModules();
    process.env.RADIO_UNLOCK_CODE = '1062';
    app = require('./server');
    const cookie = await zineCookie();
    expect((await tune('104.9', cookie)).body.status).toBe('static');
    expect((await tune('106.2', cookie)).body.status).toBe('locked_in');
  });

  it.each(['0921', '1081', '12345', 'abcd'])(
    'ignores RADIO_UNLOCK_CODE=%p (off the dial) and keeps the canonical code',
    async (code) => {
      jest.resetModules();
      process.env.RADIO_UNLOCK_CODE = code;
      app = require('./server');
      const cookie = await zineCookie();
      expect((await tune('104.9', cookie)).body.status).toBe('locked_in');
    }
  );

  it('opens the first Phase 1.5 drop early for that reader only', async () => {
    const zine = await zineCookie();
    await request(app).get('/studio-zine-solutions').set('Cookie', zine).expect(403);
    await request(app).get('/104_9_PIRATE_INTERCEPT.mp3').set('Cookie', zine).expect(403);

    const relay = cookieFrom(await tune('104.9', zine), 'relay_clearance');
    const both = zine + '; ' + relay;

    await request(app).get('/studio-zine-solutions').set('Cookie', both).expect(200);
    // The MP3 isn't on the relay yet: the reader gets the in-universe pending page, not a 403.
    const mp3 = await request(app).get('/104_9_PIRATE_INTERCEPT.mp3').set('Cookie', both);
    expect(mp3.status).toBe(503);
    expect(mp3.text).toContain('Transmission pending');

    // Later phases stay shut.
    await request(app).get('/nova-classified-archive').set('Cookie', both).expect(403);
    await request(app).get('/mltk-five-finger-wheel').set('Cookie', both).expect(403);
  });

  it('rejects a forged relay clearance cookie', async () => {
    const zine = await zineCookie();
    await request(app)
      .get('/studio-zine-solutions')
      .set('Cookie', zine + '; relay_clearance=' + 'a'.repeat(64))
      .expect(403);
  });

  it('counts each reader once for the admin panel', async () => {
    const zine = await zineCookie();
    const first = await tune('104.9', zine);
    const relay = cookieFrom(first, 'relay_clearance');
    await tune('104.9', zine + '; ' + relay).expect(200);

    const auth = await request(app)
      .post('/api/admin/authenticate')
      .send({ password: 'admin_test_password' });
    const session = auth.headers['set-cookie'][0];

    await request(app).get('/api/admin/radio-unlocks').expect(401);
    const res = await request(app)
      .get('/api/admin/radio-unlocks')
      .set('Cookie', session)
      .expect(200);
    expect(res.body.stats.count).toBe(1);
    expect(res.body.stats.first).toEqual(expect.any(String));
  });

  it('jams the signal after too many tunes from one address', async () => {
    let last;
    for (let i = 0; i < 61; i++) {
      last = await tune('88.' + (i % 10));
    }
    expect(last.status).toBe(429);
    expect(last.body).toEqual({ status: 'jammed' });
  });
});

describe('normaliseFrequency', () => {
  const { normaliseFrequency } = require('./src/radioUnlock');

  it.each([
    ['104.9', '1049'],
    ['1049', '1049'],
    [' 104.9 FM ', '1049'],
    ['104.9MHz', '1049'],
  ])('reads %p as %p', (input, expected) => {
    expect(normaliseFrequency(input)).toBe(expected);
  });

  it.each([['88.0'], ['104.99'], ['abcd'], [''], [1049], [null], ['1'.repeat(30)]])(
    'rejects %p',
    (input) => {
      expect(normaliseFrequency(input)).toBeNull();
    }
  );
});
