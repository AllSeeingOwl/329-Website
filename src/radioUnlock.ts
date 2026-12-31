import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { redis, isRedisAvailable } from './redis';
import { getActivePhase } from '../db';
import { isPhaseReached } from './extraFiles';
import { ROGUE_RELAY_TRANSCRIPT } from './rogueRelayTranscript';
import { hasEarlyAccess, hasZineAccess, setEarlyAccessCookie } from './phaseAccess';

/**
 * Ollie's radio scanner: the Uncut Puzzle's 4-digit code, entered as a frequency.
 *
 * POST /api/radio/tune  { frequency: "104.9" }  (also accepts "1049")
 *   - Needs the zine access cookie: only readers who entered the zine serial hold a receiver licence.
 *   - The code is checked here, never in the browser. A match sets the relay clearance cookie, which
 *     opens the first Phase 1.5 drop for that reader before the site moves on (src/phaseAccess.ts),
 *     and returns the broadcast transcript and the intercept audio URL.
 *   - Rate limited per IP with a bounded map (the dial fires a request each time it settles).
 *
 * From Phase 2 a match also returns nextBroadcast, the Rogue Relay Intercept.
 *
 * Response: { status: 'locked_in', transcript, audioUrl, nextBroadcast? } | { status: 'static' }
 *           | { status: 'no_licence' } (403) | { status: 'jammed' } (429)
 *
 * The code defaults to the canonical answer (FAITHFULLY-06-1049 → 1049). RADIO_UNLOCK_CODE on Render
 * overrides it. It must be one the dial can reach (88.0–108.0 MHz, so 1000–1080); anything else is
 * ignored and the default is used.
 */

const DEFAULT_UNLOCK_CODE = '1049';
const AUDIO_URL = '/104_9_PIRATE_INTERCEPT.mp3';

const NEXT_BROADCAST_PHASE_ID = 'phase2';
const NEXT_BROADCAST = {
  title: 'ROGUE RELAY INTERCEPT',
  transcript: ROGUE_RELAY_TRANSCRIPT,
  audioUrl: '/ROGUE_RELAY_INTERCEPT.mp3',
};

const TRANSCRIPT =
  '[FREQUENCY: 104.9 FM // FOUR CORNERS RADIO TRANSMISSION]\n\n' +
  'ALAN SMITHEE: "Welcome back to The Glitch and The Gambit. Today\'s corporate-approved playlist opens with Huey Lewis and the News performing Hip to Be Scare. Please ignore any digital interference."\n' +
  "OLLIE RADIAN: \"Dig it, daddy-o! If you're scanning the airwaves for the Asp Boy's records, make sure you don't trip the Rat traps! We’ve got Cheeps playing on the monitor and a Harmonic Humdinger humming at high voltage!\"\n" +
  'ALAN SMITHEE: "Indeed. Next up is Talking Heads with Psycro Killer, followed by Bobby Day singing Rockin’ Rovin. If your receiver displays an ISBN anomaly, adjust your dial."\n' +
  'OLLIE RADIAN: "Stay tuned, groovy cats — sorry, sorry — don’t touch that dial, you lot! The Viper enforcers are searching the Efficiency Express, but Team Rabbit holds the Frequency! Keep your eyes on Index Line Eight!"\n' +
  'CAPTAIN OVERHERE (V.O.): "Computer... prepare the Zero-point Extraction! Code string: R-O-E!"\n\n' +
  '[RELAY CLEARANCE LOGGED // THIS RECEIVER IS CLEARED FOR THE NEXT DROP]';

// The dial runs 88.0–108.0 MHz, so only 1000–1080 can be tuned as a four-digit code.
const isDialableCode = (code: string): boolean =>
  /^\d{4}$/.test(code) && Number(code) >= 1000 && Number(code) <= 1080;

const getUnlockCode = (): string => {
  const configured = (process.env.RADIO_UNLOCK_CODE || '').trim();
  return isDialableCode(configured) ? configured : DEFAULT_UNLOCK_CODE;
};

/** "104.9", "1049" or " 104.9 FM" → "1049". Anything else → null. */
export const normaliseFrequency = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > 20) return null;
  const digits = value.replace(/fm|mhz/gi, '').replace(/[\s.]/g, '');
  return /^\d{4}$/.test(digits) ? digits : null;
};

const matchesCode = (digits: string): boolean => {
  const expected = Buffer.from(getUnlockCode());
  const actual = Buffer.from(digits);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

// --- Solve statistics (admin panel) -------------------------------------------------------------

const STATS_COUNT_KEY = 'radio:unlocks:count';
const STATS_FIRST_KEY = 'radio:unlocks:first';
const STATS_LAST_KEY = 'radio:unlocks:last';

export interface RadioUnlockStats {
  count: number;
  first: string | null;
  last: string | null;
}

let inMemoryStats: RadioUnlockStats = { count: 0, first: null, last: null };

const recordUnlock = async (): Promise<void> => {
  const now = new Date().toISOString();
  if (isRedisAvailable()) {
    await redis.incr(STATS_COUNT_KEY);
    await redis.set(STATS_FIRST_KEY, now, { nx: true });
    await redis.set(STATS_LAST_KEY, now);
    return;
  }
  inMemoryStats = {
    count: inMemoryStats.count + 1,
    first: inMemoryStats.first || now,
    last: now,
  };
};

export const getRadioUnlockStats = async (): Promise<RadioUnlockStats> => {
  if (isRedisAvailable()) {
    const [count, first, last] = await Promise.all([
      redis.get(STATS_COUNT_KEY),
      redis.get(STATS_FIRST_KEY),
      redis.get(STATS_LAST_KEY),
    ]);
    return {
      count: Number(count) || 0,
      first: typeof first === 'string' ? first : null,
      last: typeof last === 'string' ? last : null,
    };
  }
  return { ...inMemoryStats };
};

// --- Rate limiting: per IP, bounded map with O(1) eviction ---------------------------------------

interface RateLimitRecord {
  count: number;
  firstAttempt: number;
}
const tuneRateLimitMap = new Map<string, RateLimitRecord>();
const TUNE_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const TUNE_MAX_ATTEMPTS = 60;
const MAX_RATE_LIMIT_ENTRIES = 1000;

const isRateLimited = (ip: string): boolean => {
  const now = Date.now();
  const record = tuneRateLimitMap.get(ip) || { count: 0, firstAttempt: now };
  if (tuneRateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES && !tuneRateLimitMap.has(ip)) {
    const oldestKey = tuneRateLimitMap.keys().next().value;
    if (oldestKey !== undefined) tuneRateLimitMap.delete(oldestKey);
  }
  if (now - record.firstAttempt > TUNE_RATE_LIMIT_WINDOW_MS) {
    record.count = 1;
    record.firstAttempt = now;
  } else {
    record.count++;
  }
  tuneRateLimitMap.set(ip, record);
  return record.count > TUNE_MAX_ATTEMPTS;
};

const router = Router();

router.post('/api/radio/tune', async (req: Request, res: Response) => {
  try {
    const ip: string = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ status: 'jammed' });
      return;
    }

    if (!hasZineAccess(req)) {
      res.status(403).json({ status: 'no_licence' });
      return;
    }

    const digits = normaliseFrequency((req.body || {}).frequency);
    if (!digits || !matchesCode(digits)) {
      res.json({ status: 'static' });
      return;
    }

    if (!hasEarlyAccess(req)) {
      setEarlyAccessCookie(res);
      try {
        await recordUnlock();
      } catch (error) {
        // Statistics are best effort: never hold back the reader's broadcast over them.
        console.error(
          'Failed to record radio unlock:',
          error instanceof Error ? error.message : error
        );
      }
    }

    const hasNext = isPhaseReached(NEXT_BROADCAST_PHASE_ID, await getActivePhase());
    res.json({
      status: 'locked_in',
      transcript: TRANSCRIPT,
      audioUrl: AUDIO_URL,
      ...(hasNext ? { nextBroadcast: NEXT_BROADCAST } : {}),
    });
  } catch (error) {
    console.error('Failed to process radio tune:', error instanceof Error ? error.message : error);
    res.status(500).json({ status: 'static' });
  }
});

export default router;
