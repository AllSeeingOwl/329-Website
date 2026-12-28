import { Router, Request, Response } from 'express';
import { getActivePhase, MLTK_PHASES } from '../db';
import { findActiveParcel, parseAddress, recordOpen, BiribiAddress } from './biribiParcels';
import { misdeliveryFor, regionForHub } from './biribiMisdeliveries';
import { isAdminRequest } from './phaseAccess';

/**
 * Biribi Parcel Lockers — the public pull endpoint.
 *
 * POST /api/biribi/pull { hub, door }
 *   200 { status: 'parcel', region, sender, title, text }
 *   200 { status: 'misdelivery', region, text }  (empty locker, or parcel switched off)
 *   400 invalid | 403 closed (held back, not an admin) | 429 jammed | 503 network_down
 *
 * Nothing about the reader is stored. Addresses and parcel contents are never logged.
 */

export { regionForHub };

const LOCKER_MODULE = 'biribi-lockers.html';

// Rate limiting: per IP, bounded map with O(1) eviction (same pattern as /api/wheel/spin).
interface RateLimitRecord {
  count: number;
  firstAttempt: number;
}
const pullRateLimitMap = new Map<string, RateLimitRecord>();
const PULL_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const PULL_MAX_ATTEMPTS = 20;
const MAX_RATE_LIMIT_ENTRIES = 1000;

const isRateLimited = (ip: string): boolean => {
  const now = Date.now();
  const record = pullRateLimitMap.get(ip) || { count: 0, firstAttempt: now };
  if (pullRateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES && !pullRateLimitMap.has(ip)) {
    const oldestKey = pullRateLimitMap.keys().next().value;
    if (oldestKey !== undefined) pullRateLimitMap.delete(oldestKey);
  }
  if (now - record.firstAttempt > PULL_RATE_LIMIT_WINDOW_MS) {
    record.count = 1;
    record.firstAttempt = now;
  } else {
    record.count++;
  }
  pullRateLimitMap.set(ip, record);
  return record.count > PULL_MAX_ATTEMPTS;
};

export const resetBiribiRateLimit = (): void => {
  pullRateLimitMap.clear();
};

const areLockersLive = async (): Promise<boolean> => {
  const activePhaseId = await getActivePhase();
  const phase = MLTK_PHASES.find((p) => p.id === activePhaseId);
  return !!phase && !phase.heldBackModules.includes(LOCKER_MODULE);
};

// Storage error messages can quote the command (and so the address) or the stored parcel.
const errorName = (error: unknown): string => (error instanceof Error ? error.name : 'unknown');

const countOpen = async (address: BiribiAddress): Promise<void> => {
  try {
    await recordOpen(address);
  } catch (error) {
    console.error('Failed to count a Biribi parcel open:', errorName(error));
  }
};

const router = Router();

router.post('/api/biribi/pull', async (req: Request, res: Response) => {
  try {
    const ip: string = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ status: 'jammed' });
      return;
    }

    // Look the parcel up before checking the phase: in an outage the phase can read as phase 1,
    // and a failed lookup must answer "network down", not "closed".
    const address = parseAddress(req.body?.hub, req.body?.door);
    const parcel = address && (await findActiveParcel(address));

    const isAdmin = await isAdminRequest(req);
    if (!isAdmin && !(await areLockersLive())) {
      res.status(403).json({ status: 'closed' });
      return;
    }

    if (!address) {
      res.status(400).json({ status: 'invalid' });
      return;
    }

    const region = regionForHub(address.hub);
    if (!parcel) {
      res.json({ status: 'misdelivery', region, text: misdeliveryFor(address) });
      return;
    }

    if (!isAdmin) await countOpen(address);
    const { sender, title, text } = parcel;
    res.json({ status: 'parcel', region, sender, title, text });
  } catch (error) {
    console.error('Failed to pull a Biribi parcel:', errorName(error));
    res.status(503).json({ status: 'network_down' });
  }
});

export default router;
