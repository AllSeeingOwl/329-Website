import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { getActivePhase, MLTK_PHASES } from '../db';
import { redis, isRedisAvailable } from './redis';
import { getCitizenEmail, normaliseEmail } from './citizenIdentity';
import { addSubscriberToMailerLiteGroup } from './mailerlite';

/**
 * Five Finger Selection Wheel — server-side outcome.
 *
 * POST /api/wheel/spin
 *   - The server (not the browser) picks the finger, with crypto randomness.
 *   - If the request carries a valid citizen cookie (set at sign-up), the first outcome is written
 *     to that subscriber's file and they are added to the matching MailerLite group, whose
 *     automation sends the outcome email. Later spins return the same recorded outcome: the
 *     Accord allows no re-spins, and each subscriber gets one outcome email at most.
 *   - Without a cookie the visitor still gets a random outcome; nothing is stored or sent.
 *
 * Response: { outcome: 'PINKY' | ..., status: 'logged' | 'on_file' | 'anonymous' }
 * The response never contains the email address.
 *
 * MailerLite configuration (Render → Environment), one numeric group id per outcome:
 *   MAILERLITE_WHEEL_GROUP_PINKY, _RING, _MIDDLE, _INDEX, _THUMB
 * A missing group id simply means no email is sent for that outcome.
 */

export const WHEEL_OUTCOMES = ['PINKY', 'RING', 'MIDDLE', 'INDEX', 'THUMB'] as const;
export type WheelOutcome = (typeof WHEEL_OUTCOMES)[number];
export type WheelSpinStatus = 'logged' | 'on_file' | 'anonymous';

const WHEEL_MODULE = 'mltk-five-finger-wheel.html';
const KEY_PREFIX = 'wheel:outcome:';

interface WheelRecord {
  outcome: WheelOutcome;
  timestamp: string;
}

// In-memory fallback when Redis is not configured (local dev / tests). Bounded, O(1) eviction.
const MAX_IN_MEMORY_RECORDS = 5000;
const inMemoryRecords = new Map<string, WheelRecord>();

const isWheelOutcome = (value: unknown): value is WheelOutcome =>
  typeof value === 'string' && (WHEEL_OUTCOMES as readonly string[]).includes(value);

const parseRecord = (raw: unknown): WheelRecord | null => {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && isWheelOutcome((parsed as WheelRecord).outcome)) return parsed as WheelRecord;
  } catch {
    // fall through
  }
  return null;
};

/**
 * Stores the outcome only if the subscriber has none yet. Returns the outcome on file afterwards
 * and whether this call created it.
 */
const recordOutcomeOnce = async (
  email: string,
  candidate: WheelOutcome
): Promise<{ outcome: WheelOutcome; created: boolean }> => {
  const key = KEY_PREFIX + email;
  const record: WheelRecord = { outcome: candidate, timestamp: new Date().toISOString() };

  if (isRedisAvailable()) {
    const result = await redis.set(key, JSON.stringify(record), { nx: true });
    if (result === 'OK') return { outcome: candidate, created: true };
    const existing = parseRecord(await redis.get(key));
    if (existing) return { outcome: existing.outcome, created: false };
    // Unreadable value: overwrite it rather than leave the subscriber stuck.
    await redis.set(key, JSON.stringify(record));
    return { outcome: candidate, created: true };
  }

  const existing = inMemoryRecords.get(key);
  if (existing) return { outcome: existing.outcome, created: false };
  if (inMemoryRecords.size >= MAX_IN_MEMORY_RECORDS) {
    const oldestKey = inMemoryRecords.keys().next().value;
    if (oldestKey !== undefined) inMemoryRecords.delete(oldestKey);
  }
  inMemoryRecords.set(key, record);
  return { outcome: candidate, created: true };
};

/** Removes a subscriber's recorded outcome (data deletion requests). Returns true if one existed. */
export const deleteWheelOutcome = async (email: string): Promise<boolean> => {
  const key = KEY_PREFIX + normaliseEmail(email);
  let removed = inMemoryRecords.delete(key);
  if (isRedisAvailable()) {
    removed = Number(await redis.del(key)) > 0 || removed;
  }
  return removed;
};

export const resetWheelOutcomes = (): void => {
  inMemoryRecords.clear();
  spinRateLimitMap.clear();
};

const getGroupIdForOutcome = (outcome: WheelOutcome): string =>
  (process.env[`MAILERLITE_WHEEL_GROUP_${outcome}`] || '').trim();

const pickOutcome = (): WheelOutcome => WHEEL_OUTCOMES[crypto.randomInt(WHEEL_OUTCOMES.length)];

// Rate limiting: per IP, bounded map with O(1) eviction (same pattern as /api/emails/collect).
interface RateLimitRecord {
  count: number;
  firstAttempt: number;
}
const spinRateLimitMap = new Map<string, RateLimitRecord>();
const SPIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SPIN_MAX_ATTEMPTS = 30;
const MAX_RATE_LIMIT_ENTRIES = 1000;

const isRateLimited = (ip: string): boolean => {
  const now = Date.now();
  const record = spinRateLimitMap.get(ip) || { count: 0, firstAttempt: now };
  if (spinRateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES && !spinRateLimitMap.has(ip)) {
    const oldestKey = spinRateLimitMap.keys().next().value;
    if (oldestKey !== undefined) spinRateLimitMap.delete(oldestKey);
  }
  if (now - record.firstAttempt > SPIN_RATE_LIMIT_WINDOW_MS) {
    record.count = 1;
    record.firstAttempt = now;
  } else {
    record.count++;
  }
  spinRateLimitMap.set(ip, record);
  return record.count > SPIN_MAX_ATTEMPTS;
};

const isWheelLive = async (): Promise<boolean> => {
  const activePhaseId = await getActivePhase();
  const phase = MLTK_PHASES.find((p) => p.id === activePhaseId);
  return !!phase && !phase.heldBackModules.includes(WHEEL_MODULE);
};

const router = Router();

router.post('/api/wheel/spin', async (req: Request, res: Response) => {
  try {
    const ip: string = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many spins, please try again later.' });
      return;
    }

    if (!(await isWheelLive())) {
      res.status(403).json({ error: 'The wheel is not available yet.' });
      return;
    }

    const email = getCitizenEmail(req);
    if (!email) {
      res.json({ outcome: pickOutcome(), status: 'anonymous' as WheelSpinStatus });
      return;
    }

    const { outcome, created } = await recordOutcomeOnce(email, pickOutcome());
    if (created) {
      // Best effort: MailerLite's automation sends the email; never block the spin on it.
      void addSubscriberToMailerLiteGroup(email, getGroupIdForOutcome(outcome));
    }
    res.json({ outcome, status: (created ? 'logged' : 'on_file') as WheelSpinStatus });
  } catch (error) {
    console.error('Failed to process wheel spin:', error instanceof Error ? error.message : error);
    res.status(500).json({ error: 'Failed to process spin' });
  }
});

export default router;
