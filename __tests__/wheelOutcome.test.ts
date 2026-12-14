/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import request from 'supertest';
import app from '../server';
import { clearAllEmails, setActivePhase } from '../db';
import { resetInMemConfig } from '../src/routes/admin';
import { CITIZEN_COOKIE, createCitizenToken, verifyCitizenToken } from '../src/citizenIdentity';
import { WHEEL_OUTCOMES, deleteWheelOutcome, resetWheelOutcomes } from '../src/wheelOutcome';
import * as mailerlite from '../src/mailerlite';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

const citizenCookie = (email: string) =>
  `${CITIZEN_COOKIE}=${encodeURIComponent(createCitizenToken(email))}`;

describe('citizen identity token', () => {
  it('round-trips a normalised email', () => {
    expect(verifyCitizenToken(createCitizenToken('  Reader@Example.com '))).toBe(
      'reader@example.com'
    );
  });

  it('rejects a token whose email was swapped', () => {
    const token = createCitizenToken('reader@example.com');
    const signature = token.split('.')[1];
    const forged = Buffer.from('victim@example.com').toString('base64url') + '.' + signature;
    expect(verifyCitizenToken(forged)).toBeNull();
  });

  it('rejects malformed tokens', () => {
    expect(verifyCitizenToken(undefined)).toBeNull();
    expect(verifyCitizenToken('')).toBeNull();
    expect(verifyCitizenToken('no-dot')).toBeNull();
    expect(verifyCitizenToken('abc.' + 'z'.repeat(64))).toBeNull();
  });
});

describe('POST /api/emails/collect sets the citizen cookie', () => {
  beforeEach(async () => {
    await clearAllEmails();
    resetInMemConfig();
    (app as any).resetEmailRateLimitMap?.();
  });

  it('issues an httpOnly signed cookie for the submitted email', async () => {
    const res = await request(app)
      .post('/api/emails/collect')
      .send({ email: 'Citizen@Example.com', source: 'system_override' });

    expect(res.status).toBe(200);
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] || []);
    const citizen = cookies.find((c) => c.startsWith(CITIZEN_COOKIE + '='));
    expect(citizen).toBeDefined();
    expect(citizen).toMatch(/HttpOnly/i);
    expect(citizen).toMatch(/SameSite=Lax/i);

    const value = decodeURIComponent(citizen!.split(';')[0].split('=').slice(1).join('='));
    expect(verifyCitizenToken(value)).toBe('citizen@example.com');
  });
});

describe('POST /api/wheel/spin', () => {
  let groupSpy: jest.SpyInstance;
  const ENV_KEYS = WHEEL_OUTCOMES.map((o) => `MAILERLITE_WHEEL_GROUP_${o}`);

  beforeEach(async () => {
    resetWheelOutcomes();
    await setActivePhase('phase2');
    groupSpy = jest.spyOn(mailerlite, 'addSubscriberToMailerLiteGroup').mockResolvedValue(true);
    WHEEL_OUTCOMES.forEach((o, i) => {
      process.env[`MAILERLITE_WHEEL_GROUP_${o}`] = String(1000 + i);
    });
  });

  afterEach(async () => {
    groupSpy.mockRestore();
    ENV_KEYS.forEach((k) => delete process.env[k]);
    resetWheelOutcomes();
    await setActivePhase('phase1');
  });

  it('is refused while the wheel is held back in the active phase', async () => {
    await setActivePhase('phase1');
    const res = await request(app).post('/api/wheel/spin').send({});
    expect(res.status).toBe(403);
    expect(groupSpy).not.toHaveBeenCalled();
  });

  it('returns an unrecorded outcome to visitors without a citizen file', async () => {
    const res = await request(app).post('/api/wheel/spin').send({});
    expect(res.status).toBe(200);
    expect(WHEEL_OUTCOMES).toContain(res.body.outcome);
    expect(res.body.status).toBe('anonymous');
    expect(groupSpy).not.toHaveBeenCalled();
  });

  it('treats a forged cookie as anonymous', async () => {
    const res = await request(app)
      .post('/api/wheel/spin')
      .set(
        'Cookie',
        `${CITIZEN_COOKIE}=${Buffer.from('victim@example.com').toString('base64url')}.${'a'.repeat(64)}`
      )
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('anonymous');
    expect(groupSpy).not.toHaveBeenCalled();
  });

  it('logs the first outcome and adds the subscriber to that outcome group once', async () => {
    const cookie = citizenCookie('spinner@example.com');

    const first = await request(app).post('/api/wheel/spin').set('Cookie', cookie).send({});
    expect(first.status).toBe(200);
    expect(first.body.status).toBe('logged');
    expect(JSON.stringify(first.body)).not.toContain('spinner@example.com');

    const expectedGroup = String(1000 + WHEEL_OUTCOMES.indexOf(first.body.outcome));
    expect(groupSpy).toHaveBeenCalledTimes(1);
    expect(groupSpy).toHaveBeenCalledWith('spinner@example.com', expectedGroup);

    for (let i = 0; i < 3; i++) {
      const again = await request(app).post('/api/wheel/spin').set('Cookie', cookie).send({});
      expect(again.body).toEqual({ outcome: first.body.outcome, status: 'on_file' });
    }
    expect(groupSpy).toHaveBeenCalledTimes(1);
  });

  it('lets a deleted subscriber spin afresh', async () => {
    const cookie = citizenCookie('forgetme@example.com');
    await request(app).post('/api/wheel/spin').set('Cookie', cookie).send({});

    expect(await deleteWheelOutcome('ForgetMe@example.com')).toBe(true);

    const res = await request(app).post('/api/wheel/spin').set('Cookie', cookie).send({});
    expect(res.body.status).toBe('logged');
    expect(groupSpy).toHaveBeenCalledTimes(2);
  });

  it('rate limits rapid spins from one address', async () => {
    let last: request.Response | undefined;
    for (let i = 0; i < 31; i++) {
      last = await request(app).post('/api/wheel/spin').send({});
    }
    expect(last!.status).toBe(429);
  });
});

describe('addSubscriberToMailerLiteGroup', () => {
  const ORIGINAL_KEY = process.env.MAILERLITE_API_KEY;
  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.MAILERLITE_API_KEY;
    else process.env.MAILERLITE_API_KEY = ORIGINAL_KEY;
  });

  it('does nothing when MailerLite is not configured', async () => {
    delete process.env.MAILERLITE_API_KEY;
    const fetchFn = jest.fn();
    expect(await mailerlite.addSubscriberToMailerLiteGroup('a@b.co', '123', fetchFn as any)).toBe(
      false
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('does nothing for a non-numeric group id', async () => {
    process.env.MAILERLITE_API_KEY = 'test-key';
    const fetchFn = jest.fn();
    expect(await mailerlite.addSubscriberToMailerLiteGroup('a@b.co', '', fetchFn as any)).toBe(
      false
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('upserts the subscriber into the group', async () => {
    process.env.MAILERLITE_API_KEY = 'test-key';
    const fetchFn = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    expect(await mailerlite.addSubscriberToMailerLiteGroup('a@b.co', '42', fetchFn as any)).toBe(
      true
    );
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://connect.mailerlite.com/api/subscribers');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body)).toEqual({ email: 'a@b.co', groups: ['42'] });
  });
});
