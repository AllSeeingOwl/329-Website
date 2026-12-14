import crypto from 'crypto';
import { Request, Response } from 'express';

/**
 * Remembers which subscriber is using this browser, so in-world tools (the Five Finger Wheel)
 * can act on "your citizen file" without asking for an email address again.
 *
 * Set by /api/emails/collect after a successful sign-up. The cookie is httpOnly and HMAC-signed,
 * so client JS can't read it and a visitor can't forge one for somebody else's address — which
 * is what stops the wheel from being used to send outcome emails to strangers.
 *
 * Format: base64url(email) + '.' + hex HMAC-SHA256(secret, 'citizen:v1:' + email)
 */

export const CITIZEN_COOKIE = 'mltk_citizen';
const CITIZEN_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 180 days
const MAX_EMAIL_LENGTH = 254;

const getCitizenSecret = (): string =>
  process.env.ACCESS_COOKIE_SECRET ||
  process.env.AUTH_PASSWORD ||
  process.env.ADMIN_PASSWORD ||
  'local-dev-citizen-secret';

const sign = (email: string): string =>
  crypto
    .createHmac('sha256', getCitizenSecret())
    .update('citizen:v1:' + email)
    .digest('hex');

export const normaliseEmail = (email: string): string => email.trim().toLowerCase();

export const createCitizenToken = (email: string): string => {
  const clean = normaliseEmail(email);
  return Buffer.from(clean, 'utf8').toString('base64url') + '.' + sign(clean);
};

/** Returns the verified (lower-cased) email from a token, or null if it is missing or forged. */
export const verifyCitizenToken = (token: string | null | undefined): string | null => {
  if (!token || token.length > 600) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;

  const encoded = token.substring(0, dot);
  const signature = token.substring(dot + 1);
  if (!/^[0-9a-f]{64}$/.test(signature)) return null;

  let email: string;
  try {
    email = Buffer.from(encoded, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  if (!email || email.length > MAX_EMAIL_LENGTH || email !== normaliseEmail(email)) return null;

  const expected = Buffer.from(sign(email));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  return email;
};

const readCookie = (req: Request, name: string): string | null => {
  const header = req.headers.cookie;
  if (!header) return null;
  const prefix = name + '=';
  const parts = header.split(';');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (part.startsWith(prefix)) return decodeURIComponent(part.substring(prefix.length));
  }
  return null;
};

export const getCitizenEmail = (req: Request): string | null =>
  verifyCitizenToken(readCookie(req, CITIZEN_COOKIE));

export const setCitizenCookie = (res: Response, email: string): void => {
  res.cookie(CITIZEN_COOKIE, createCitizenToken(email), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: CITIZEN_MAX_AGE_MS,
    path: '/',
  });
};
