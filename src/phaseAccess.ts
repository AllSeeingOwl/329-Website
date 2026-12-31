import crypto from 'crypto';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { getActivePhase, MLTK_PHASES } from '../db';
import { extractSessionToken, validateAdminSession } from './middleware/adminAuth';
import { resolveRequestPath } from './requestPath';
import {
  ExtraFile,
  findExtraFile,
  isPhaseReached,
  listExtraFiles,
  storedFileFor,
} from './extraFiles';
import { StoredFile, sendStoredFile } from './fileStorage';
import { findZineFile } from './zineFiles';

/**
 * Server-side enforcement for the ARG release phases.
 *
 * 1. Held-back modules (per the active phase in MLTK_PHASES) are refused with a held-back page
 *    unless the request carries a valid admin session (admins can preview). ARG modules get the
 *    in-universe page; studio pages (studio-*) get a plain studio one, so the two sides stay apart.
 * 2. Zine downloads require the zine access cookie, issued by /api/verify after the reader enters
 *    the serial from the physical zine. Without it the reader is sent to /system-override.
 * 3. Zine downloads come from private storage (src/zineFiles.ts), never from public/. One that hasn't
 *    been uploaded yet (the commissioned art hasn't landed) gets an in-universe "transmission pending" page (503) instead of a 404. The studio-built stand-ins are
 *    admin-only reference guides (src/referenceGuides.ts) and are never served here.
 * 4. Early Phase 1.5 access: a reader who solves the Uncut Puzzle and tunes Ollie's scanner to the
 *    code (src/radioUnlock.ts) gets the signed relay clearance cookie. It lets that reader into the
 *    modules of the first Phase 1.5 drop before the whole site moves on. Downloads still need the
 *    zine cookie as well. The Rogue Relay Intercept (Phase 2) is only for readers who hold it.
 */

const ZINE_ACCESS_COOKIE = 'zine_access';
const ZINE_ACCESS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const EARLY_ACCESS_COOKIE = 'relay_clearance';
const EARLY_ACCESS_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
/** The phase whose modules the relay clearance opens early. */
const EARLY_ACCESS_PHASE_ID = 'phase1_5_email1';

const getAccessSecret = (): string =>
  process.env.ACCESS_COOKIE_SECRET ||
  process.env.AUTH_PASSWORD ||
  process.env.ADMIN_PASSWORD ||
  'local-dev-zine-access-secret';

/** Deterministic HMAC tokens: they rotate automatically if the secret (or zine password) changes. */
const createSignedToken = (purpose: string): string =>
  crypto.createHmac('sha256', getAccessSecret()).update(purpose).digest('hex');
const createZineAccessToken = (): string => createSignedToken('zine-access:v1');
const createEarlyAccessToken = (): string => createSignedToken('relay-clearance:v1');

const readCookie = (req: Request, name: string): string | null => {
  const header = req.headers.cookie;
  if (!header) return null;
  const prefix = name + '=';
  const parts = header.split(';');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (part.startsWith(prefix)) return part.substring(prefix.length);
  }
  return null;
};

const hasSignedCookie = (req: Request, name: string, expectedToken: string): boolean => {
  const value = readCookie(req, name);
  if (!value || value.length !== 64) return false;
  const expected = Buffer.from(expectedToken);
  const actual = Buffer.from(value);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const setSignedCookie = (res: Response, name: string, token: string, maxAge: number): void => {
  res.cookie(name, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge,
    path: '/',
  });
};

export const hasZineAccess = (req: Request): boolean =>
  hasSignedCookie(req, ZINE_ACCESS_COOKIE, createZineAccessToken());

export const setZineAccessCookie = (res: Response): void =>
  setSignedCookie(res, ZINE_ACCESS_COOKIE, createZineAccessToken(), ZINE_ACCESS_MAX_AGE_MS);

export const hasEarlyAccess = (req: Request): boolean =>
  hasSignedCookie(req, EARLY_ACCESS_COOKIE, createEarlyAccessToken());

export const setEarlyAccessCookie = (res: Response): void =>
  setSignedCookie(res, EARLY_ACCESS_COOKIE, createEarlyAccessToken(), EARLY_ACCESS_MAX_AGE_MS);

/** Modules the relay clearance opens early (those live in the first Phase 1.5 drop). */
const getEarlyAccessModules = (): string[] => {
  const phase = MLTK_PHASES.find((p) => p.id === EARLY_ACCESS_PHASE_ID);
  return phase ? phase.activeModules : [];
};

export const isAdminRequest = async (req: Request): Promise<boolean> => {
  const token = extractSessionToken(req);
  if (!token) return false;
  try {
    return await validateAdminSession(token, req.ip || 'unknown');
  } catch {
    return false;
  }
};

/** Files added in the admin panel: switched on, and the site (or this reader) has reached the phase. */
const isExtraFileOpen = (file: ExtraFile, activePhase: string, req: Request): boolean =>
  file.active &&
  (isPhaseReached(file.phase, activePhase) ||
    (file.phase === EARLY_ACCESS_PHASE_ID && hasEarlyAccess(req)));

/** The added files to show this reader on the download page. */
export const listOpenDownloads = async (
  req: Request
): Promise<{ title: string; name: string; url: string }[]> => {
  const [files, activePhase] = await Promise.all([listExtraFiles(), getActivePhase()]);
  return files
    .filter(
      (f) =>
        f.listed &&
        f.uploadedAt &&
        isExtraFileOpen(f, activePhase, req) &&
        (f.access === 'anyone' || hasZineAccess(req))
    )
    .map(({ title, name }) => ({ title, name, url: `/files/${name}` }));
};

/** Normalises a request path to the bare filename used in MLTK_PHASES (e.g. "/foo" -> "foo"). */
const toModuleName = (reqPath: string): string => reqPath.replace(/^\/+/, '');

const isHeldBack = (moduleName: string, heldBack: string[]): boolean => {
  if (!moduleName) return false;
  for (let i = 0; i < heldBack.length; i++) {
    const entry = heldBack[i];
    if (entry === moduleName || entry === moduleName + '.html') return true;
  }
  return false;
};

const EXTRA_FILES_PREFIX = 'files/';

export const createPhaseAccessMiddleware = (publicDir: string) => {
  const heldBackPage = path.join(publicDir, 'held-back.html');
  const studioHeldBackPage = path.join(publicDir, 'held-back-studio.html');
  const pendingPage = path.join(publicDir, 'transmission-pending.html');

  /** A download that isn't in private storage yet gets the in-universe pending page. */
  const sendDownload = async (file: StoredFile, req: Request, res: Response): Promise<void> => {
    if (await sendStoredFile(file, req, res)) return;
    res.status(503).set('Retry-After', '86400').sendFile(pendingPage);
  };

  /**
   * /files/<name>. A file that is off, too early or doesn't exist gets the same answer, so nobody
   * can tell which names are in use.
   */
  const handleExtraFile = async (
    name: string,
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const file = await findExtraFile(name.toLowerCase());
      if (await isAdminRequest(req)) {
        if (file) await sendDownload(storedFileFor(file.name), req, res);
        else next();
        return;
      }
      if (!file || !isExtraFileOpen(file, await getActivePhase(), req)) {
        res.status(403).sendFile(heldBackPage);
        return;
      }
      if (file.access !== 'anyone' && !hasZineAccess(req)) {
        res.redirect(302, '/system-override');
        return;
      }
      await sendDownload(storedFileFor(file.name), req, res);
    } catch (error) {
      console.error('Could not look up a file:', error instanceof Error ? error.message : error);
      res.status(503).set('Retry-After', '86400').sendFile(pendingPage);
    }
  };

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    let moduleName: string;
    try {
      moduleName = toModuleName(resolveRequestPath(req.path));
    } catch {
      next();
      return;
    }

    if (moduleName.startsWith(EXTRA_FILES_PREFIX)) {
      await handleExtraFile(moduleName.slice(EXTRA_FILES_PREFIX.length), req, res, next);
      return;
    }

    const download = findZineFile(moduleName);

    let heldBack: string[];
    try {
      const activePhaseId = await getActivePhase();
      const phase = MLTK_PHASES.find((p) => p.id === activePhaseId);
      heldBack = phase ? phase.heldBackModules : [];
    } catch {
      heldBack = [];
    }

    let moduleHeldBack = isHeldBack(moduleName, heldBack);
    if (moduleHeldBack && isHeldBack(moduleName, getEarlyAccessModules()) && hasEarlyAccess(req)) {
      moduleHeldBack = false;
    }
    if (!moduleHeldBack && !download) {
      next();
      return;
    }

    if (await isAdminRequest(req)) {
      if (download) {
        await sendDownload(download, req, res);
      } else {
        next();
      }
      return;
    }

    if (moduleHeldBack) {
      res
        .status(403)
        .sendFile(moduleName.startsWith('studio-') ? studioHeldBackPage : heldBackPage);
      return;
    }

    if (!download) {
      next();
      return;
    }

    if (!hasZineAccess(req)) {
      res.redirect(302, '/system-override');
      return;
    }

    if (download.needsRelayClearance && !hasEarlyAccess(req)) {
      res.redirect(302, '/ollies-radio-scanner');
      return;
    }

    await sendDownload(download, req, res);
  };
};
