import express, { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import adminAuth, {
  handleAdminLogin,
  extractSessionToken,
  destroyAdminSession,
  verifyBypassKey,
  createAdminSession,
  logAuthAttempt,
  isRateLimited,
  recordFailedAttempt,
  clearRateLimit,
  deriveCsrfToken,
} from '../middleware/adminAuth';
import { forgetMailerLiteSubscriber } from '../mailerlite';
import { deleteWheelOutcome } from '../wheelOutcome';
import { getRadioUnlockStats } from '../radioUnlock';
import {
  parseParcel,
  listParcels,
  createParcel,
  updateParcel,
  deleteParcel,
  toId,
} from '../biribiParcels';
import {
  REFERENCE_GUIDES,
  findReferenceGuide,
  referenceDownloadName,
  resolveReferenceGuidesDir,
} from '../referenceGuides';
import { ZINE_FILES, findZineFile } from '../zineFiles';
import {
  MAX_FILE_BYTES,
  deleteStoredFile,
  getStoredFileInfo,
  isStorageConnected,
  saveStoredFile,
} from '../fileStorage';
import {
  createExtraFile,
  deleteExtraFile,
  findExtraFile,
  listExtraFiles,
  matchesFileType,
  parseFileDetails,
  parseFileName,
  storedFileFor,
  updateExtraFile,
} from '../extraFiles';
import { redis, isRedisAvailable } from '../redis';
import {
  getAllEmails,
  clearAllEmails,
  deleteEmail,
  getDashboardConfig,
  updateDashboardConfig,
  updateAllDashboardConfig,
  setActivePhase,
  getActivePhase,
  MLTK_PHASES,
  getMaintenanceConfig,
  updateMaintenanceConfig,
  updateAllMaintenanceConfig,
} from '../../db';

const router = Router();

interface Phase {
  id: string;
  name: string;
  tier: number;
  active: boolean;
  relatedContent: string[];
  activatedAt?: string | null;
  lastModifiedBy?: string;
}

interface ActivatePhaseRequestBody {
  phaseId?: string;
  adminUser?: string;
}

interface UpdatePhaseRequestBody {
  name?: string;
  tier?: number;
  active?: boolean;
  relatedContent?: string[];
  lastModifiedBy?: string;
  adminUser?: string;
}

export interface SystemConfig {
  maintenanceMode: boolean;
  publicSiteEnabled: boolean;
  adminPanelEnabled: boolean;
  allowEmailCollection: boolean;
  emailNotificationEnabled: boolean;
  maxConcurrentSessions: number;
  sessionTimeout: number; // minutes
  emergencyLockdown: boolean;
}

const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  maintenanceMode: false,
  publicSiteEnabled: true,
  adminPanelEnabled: true,
  allowEmailCollection: true,
  emailNotificationEnabled: true,
  maxConcurrentSessions: 10,
  sessionTimeout: 15,
  emergencyLockdown: false,
};

export interface Announcement {
  id: string;
  title: string;
  content: string;
  active: boolean;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
  author?: string;
}

let inMemoryAnnouncementsStore: Announcement[] = [
  {
    id: 'announcement-init-1',
    title: 'NEURAL LINK NETWORK ACTIVE',
    content: 'All surveillance nodes online. MLTK Phase 1 operational.',
    active: true,
    scheduledAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    author: 'SYSTEM',
  },
];

// ⚡ Bolt: Cache announcements in memory with a short TTL (2000ms) to prevent per-request Redis GET queries.
let announcementsCacheLastFetched = 0;
const ANNOUNCEMENTS_CACHE_TTL_MS = 2000;

export const resetInMemAnnouncements = (): void => {
  inMemoryAnnouncementsStore = [
    {
      id: 'announcement-init-1',
      title: 'NEURAL LINK NETWORK ACTIVE',
      content: 'All surveillance nodes online. MLTK Phase 1 operational.',
      active: true,
      scheduledAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      author: 'SYSTEM',
    },
  ];
  announcementsCacheLastFetched = 0;
};

export const getAnnouncementsFromStore = async (): Promise<Announcement[]> => {
  const now = Date.now();
  if (now - announcementsCacheLastFetched < ANNOUNCEMENTS_CACHE_TTL_MS) {
    return [...inMemoryAnnouncementsStore];
  }

  if (isRedisAvailable()) {
    try {
      const stored = await redis.get<Announcement[] | string>('arg:announcements');
      if (stored) {
        const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
        if (Array.isArray(parsed)) {
          inMemoryAnnouncementsStore = parsed;
        }
      }
    } catch (err) {
      console.error('Error reading announcements from Redis:', err);
    }
  }
  announcementsCacheLastFetched = now;
  return [...inMemoryAnnouncementsStore];
};

const saveAnnouncementsToStore = async (announcements: Announcement[]): Promise<void> => {
  inMemoryAnnouncementsStore = announcements;
  announcementsCacheLastFetched = Date.now();
  if (isRedisAvailable()) {
    try {
      await redis.set('arg:announcements', JSON.stringify(announcements));
    } catch (err) {
      console.error('Error saving announcements to Redis:', err);
    }
  }
};

const DEFAULT_PHASES: Phase[] = [
  {
    id: 'phase-1-zine-launch',
    name: 'Phase 1: Zine Launch',
    tier: 1,
    active: true,
    relatedContent: [
      'secure-data-drop-page.html',
      'mltk-classified-document.html',
      'UNCUT_PUZZLE.pdf',
      'VIRTUE_VILLAGE_LAYOUTS.pdf',
      '104.9-global-directives.html',
    ],
    activatedAt: new Date().toISOString(),
    lastModifiedBy: 'system',
  },
  {
    id: 'phase-1-5-email-1',
    name: 'Phase 1.5: Email Drip #1',
    tier: 1,
    active: false,
    relatedContent: ['ollies-radio-scanner.html'],
    activatedAt: null,
    lastModifiedBy: 'system',
  },
  {
    id: 'phase-1-5-email-2',
    name: 'Phase 1.5: Email Drip #2',
    tier: 2,
    active: false,
    relatedContent: ['nova-classified-archive.html', 'nova-parent-directory.html'],
    activatedAt: null,
    lastModifiedBy: 'system',
  },
  {
    id: 'phase-2-ushers-handbook',
    name: "Phase 2: Usher's Handbook Pre-Launch",
    tier: 3,
    active: false,
    relatedContent: [
      'mltk-five-finger-wheel.html',
      'mltk-virtue-village-index.html',
      'mltk-customer-service.html',
      'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    ],
    activatedAt: null,
    lastModifiedBy: 'system',
  },
];

let inMemoryPhasesStore: Phase[] = DEFAULT_PHASES.map((p) => ({
  ...p,
  relatedContent: [...p.relatedContent],
}));

// ⚡ Bolt: Cache release phases in memory with a short TTL (2000ms) to prevent per-request Redis GET queries.
let phasesCacheLastFetched = 0;
const PHASES_CACHE_TTL_MS = 2000;

let inMemoryConfigStore: SystemConfig = { ...DEFAULT_SYSTEM_CONFIG };
// ⚡ Bolt: Cache system config in memory with a short TTL (2000ms) to prevent per-request Redis GET queries.
let configCacheLastFetched = 0;
const CONFIG_CACHE_TTL_MS = 2000;

let inMemoryAuditLogs: Array<{
  timestamp: string;
  adminUser: string;
  action: string;
  phaseId: string;
  details: Record<string, unknown>;
}> = [];

export const resetInMemPhases = (): void => {
  inMemoryPhasesStore = DEFAULT_PHASES.map((p) => ({
    ...p,
    relatedContent: [...p.relatedContent],
  }));
  phasesCacheLastFetched = 0;
};

export const resetInMemConfig = (): void => {
  inMemoryConfigStore = { ...DEFAULT_SYSTEM_CONFIG };
  configCacheLastFetched = 0;
};

export const getConfigFromStore = async (): Promise<SystemConfig> => {
  const now = Date.now();
  if (now - configCacheLastFetched < CONFIG_CACHE_TTL_MS) {
    return inMemoryConfigStore;
  }

  if (isRedisAvailable()) {
    try {
      const stored = await redis.get<SystemConfig | string>('config:system');
      if (stored) {
        const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
        inMemoryConfigStore = { ...DEFAULT_SYSTEM_CONFIG, ...parsed };
      }
    } catch (err) {
      console.error('Failed to fetch system config from Redis:', err);
    }
  }
  configCacheLastFetched = now;
  return inMemoryConfigStore;
};

const saveConfigToStore = async (config: SystemConfig): Promise<void> => {
  inMemoryConfigStore = { ...config };
  configCacheLastFetched = Date.now();
  if (isRedisAvailable()) {
    try {
      await redis.set('config:system', JSON.stringify(config));
    } catch (err) {
      console.error('Failed to save system config to Redis:', err);
    }
  }
};

const getPhasesFromStore = async (): Promise<Phase[]> => {
  const now = Date.now();
  if (now - phasesCacheLastFetched < PHASES_CACHE_TTL_MS) {
    return inMemoryPhasesStore;
  }

  if (isRedisAvailable()) {
    try {
      const stored = await redis.get<Phase[] | string>('config:phases');
      if (stored) {
        const parsed = typeof stored === 'string' ? JSON.parse(stored) : stored;
        inMemoryPhasesStore = parsed;
      }
    } catch (err) {
      console.error('Failed to fetch phases from Redis:', err);
    }
  }
  phasesCacheLastFetched = now;
  return inMemoryPhasesStore;
};

const savePhasesToStore = async (phases: Phase[]): Promise<void> => {
  inMemoryPhasesStore = phases;
  phasesCacheLastFetched = Date.now();
  if (isRedisAvailable()) {
    try {
      await redis.set('config:phases', JSON.stringify(phases));
    } catch (err) {
      console.error('Failed to save phases to Redis:', err);
    }
  }
};

/**
 * Helper to extract and sanitize admin user identifier from body or headers.
 * Strips control characters/newlines and limits length to 50 chars to prevent
 * log injection and audit trail storage bloat.
 */
const getAdminUser = (req: Request): string => {
  let user = '';
  if (req.body && typeof req.body.adminUser === 'string' && req.body.adminUser.trim()) {
    user = req.body.adminUser.trim();
  } else if (
    req.body &&
    typeof req.body.lastModifiedBy === 'string' &&
    req.body.lastModifiedBy.trim()
  ) {
    user = req.body.lastModifiedBy.trim();
  } else if (
    typeof req.headers['x-admin-user'] === 'string' &&
    req.headers['x-admin-user'].trim()
  ) {
    user = req.headers['x-admin-user'].trim();
  }

  if (!user) {
    return 'admin';
  }

  // Remove control characters (e.g. newlines) and cap length to 50 chars
  return user.replace(/[\r\n\t]/g, '').slice(0, 50) || 'admin';
};

const logPhaseChange = async (
  adminUser: string,
  action: string,
  targetId: string,
  details: Record<string, unknown> = {}
): Promise<void> => {
  const timestamp = new Date().toISOString();
  const cleanAdminUser =
    String(adminUser || 'admin')
      .replace(/[\r\n\t]/g, '')
      .slice(0, 50) || 'admin';
  const cleanAction = String(action || '')
    .replace(/[\r\n\t]/g, '')
    .slice(0, 50);
  const cleanTargetId = String(targetId || '')
    .replace(/[\r\n\t]/g, '')
    .slice(0, 100);

  const logEntry = {
    timestamp,
    adminUser: cleanAdminUser,
    action: cleanAction,
    phaseId: cleanTargetId,
    details,
  };
  console.log(
    `[AUDIT TRAIL] [${timestamp}] Admin '${cleanAdminUser}' ${cleanAction} on '${cleanTargetId}'`,
    details
  );

  inMemoryAuditLogs.unshift(logEntry);
  if (inMemoryAuditLogs.length > 100) {
    inMemoryAuditLogs = inMemoryAuditLogs.slice(0, 100);
  }

  if (isRedisAvailable()) {
    try {
      await redis.lpush('admin:audit_logs', JSON.stringify(logEntry));
      await redis.ltrim('admin:audit_logs', 0, 99);
    } catch (err) {
      console.error('Failed to log audit action to Redis:', err);
    }
  }
};

/**
 * GET / POST /api/admin/quick-login
 * Quick authentication route via secret bypass key (?key=... or ?token=...).
 */
router.all('/quick-login', async (req: Request, res: Response): Promise<void> => {
  const key = req.query.key || req.query.token || req.body?.key || req.body?.token;
  const ip = req.ip || req.socket.remoteAddress || 'unknown';

  if (isRateLimited(ip)) {
    logAuthAttempt('QUICK_LOGIN', false, ip, 'Rate limit exceeded');
    res.status(429).json({
      success: false,
      message: 'Too many failed login attempts. Please try again later.',
      error: 'Too many failed login attempts. Please try again later.',
    });
    return;
  }

  if (!key || typeof key !== 'string' || !verifyBypassKey(key)) {
    recordFailedAttempt(ip);
    logAuthAttempt('QUICK_LOGIN', false, ip, 'Invalid or missing bypass key');
    res.status(401).json({
      success: false,
      message: 'Invalid or missing secret bypass key',
      error: 'Unauthorized',
    });
    return;
  }

  clearRateLimit(ip);
  logAuthAttempt('QUICK_LOGIN', true, ip, 'Secret bypass key verified');
  const session = await createAdminSession(ip);

  if (!session) {
    res.status(500).json({
      success: false,
      message: 'Failed to create session due to storage error',
      error: 'Failed to create session due to storage error',
    });
    return;
  }

  const isProduction = process.env.NODE_ENV === 'production';

  if (typeof res.cookie === 'function') {
    res.cookie('admin_session', session.token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000,
      path: '/',
    });
  }

  if (req.method === 'GET' && req.accepts(['json', 'html']) === 'html') {
    res.redirect('/admin/');
    return;
  }

  const responseBody: Record<string, unknown> = {
    success: true,
    message: 'Authenticated via secret bypass key',
    expiresAt: session.expiresAt,
    csrfToken: deriveCsrfToken(session.token),
  };

  if (!isProduction) {
    responseBody.token = session.token;
  }

  res.json(responseBody);
});

/**
 * POST /api/admin/authenticate
 * Canonical admin authentication endpoint.
 */
router.post('/authenticate', handleAdminLogin);

/**
 * GET /api/admin/csrf-token
 * Returns the anti-CSRF token for the current session, so the admin page can make changes after
 * a reload (when it only has the httpOnly session cookie).
 */
router.get('/csrf-token', adminAuth, (req: Request, res: Response): void => {
  const token = extractSessionToken(req) as string;
  res.json({ success: true, csrfToken: deriveCsrfToken(token) });
});

/**
 * POST /api/admin/phases/set
 * Sets active phase system-wide, updating dashboard module lock status and recording audit log.
 */
router.post('/phases/set', adminAuth, async (req: Request, res: Response): Promise<void> => {
  const { phaseId } = req.body || {};
  if (typeof phaseId !== 'string' || !phaseId.trim()) {
    res.status(400).json({ error: 'phaseId is required as a non-empty string' });
    return;
  }

  const cleanPhaseId = phaseId.trim();
  if (cleanPhaseId.length > 100) {
    res.status(400).json({ error: 'phaseId length exceeds allowable limit' });
    return;
  }

  try {
    const success = await setActivePhase(cleanPhaseId);
    if (success) {
      const adminUser = getAdminUser(req);
      await logPhaseChange(adminUser, 'SET_ACTIVE_PHASE', cleanPhaseId, {
        activePhaseId: cleanPhaseId,
      });
      res.json({ success: true, activePhaseId: cleanPhaseId });
    } else {
      res.status(400).json({ error: 'Invalid phaseId' });
    }
  } catch {
    res.status(500).json({ error: 'Failed to set active phase' });
  }
});

/**
 * GET /api/admin/live-phases
 * The release phases and the live one, for the admin panel. Unlike the public /api/phases it stays
 * up during maintenance and lockdown.
 */
router.get('/live-phases', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const activePhaseId = await getActivePhase();
    const phases = MLTK_PHASES.map(({ id, name, activeModules, heldBackModules }) => ({
      id,
      name,
      activeModules,
      heldBackModules,
    }));
    res.json({ success: true, activePhaseId, phases });
  } catch {
    res.status(500).json({ error: 'Failed to fetch phases' });
  }
});

/**
 * GET /api/admin/phases
 * Returns all phases and their current lock status.
 */
router.get('/phases', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const phases = await getPhasesFromStore();
    const activePhase = phases.find((p) => p.active);
    res.json({
      success: true,
      phases,
      activePhaseId: activePhase ? activePhase.id : null,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/phases:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch phase configuration' });
  }
});

/**
 * POST /api/admin/phases/activate
 * Activates a phase (unlocks related content).
 */
router.post('/phases/activate', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { phaseId } = (req.body || {}) as ActivatePhaseRequestBody;

    if (!phaseId || typeof phaseId !== 'string' || !phaseId.trim()) {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: phaseId is required',
      });
      return;
    }

    const cleanPhaseId = phaseId.trim();
    if (cleanPhaseId.length > 100) {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: phaseId length exceeds allowable limit',
      });
      return;
    }
    const phases = await getPhasesFromStore();
    const targetIndex = phases.findIndex((p) => p.id === cleanPhaseId);

    if (targetIndex === -1) {
      res.status(400).json({
        success: false,
        message: `Invalid phase data: Phase with id '${cleanPhaseId}' not found`,
      });
      return;
    }

    const user = getAdminUser(req);
    const timestamp = new Date().toISOString();

    phases[targetIndex] = {
      ...phases[targetIndex],
      active: true,
      activatedAt: timestamp,
      lastModifiedBy: user,
    };

    await savePhasesToStore(phases);
    await logPhaseChange(user, 'ACTIVATE_PHASE', cleanPhaseId, { activatedAt: timestamp });

    res.json({
      success: true,
      message: `Phase ${cleanPhaseId} activated successfully`,
      phase: phases[targetIndex],
    });
  } catch (error) {
    console.error('Error in POST /api/admin/phases/activate:', error);
    res.status(500).json({ success: false, message: 'Failed to activate phase' });
  }
});

/**
 * PUT /api/admin/phases/:phaseId
 * Updates phase configuration.
 */
router.put('/phases/:phaseId', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const phaseIdParam = Array.isArray(req.params.phaseId)
      ? req.params.phaseId[0]
      : req.params.phaseId;

    if (
      typeof phaseIdParam !== 'string' ||
      !phaseIdParam.trim() ||
      phaseIdParam.trim().length > 100
    ) {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: phaseId parameter length exceeds allowable limit',
      });
      return;
    }

    const { name, tier, active, relatedContent } = (req.body || {}) as UpdatePhaseRequestBody;

    const phases = await getPhasesFromStore();
    const targetIndex = phases.findIndex((p) => p.id === phaseIdParam);

    if (targetIndex === -1) {
      res.status(400).json({
        success: false,
        message: `Invalid phase data: Phase with id '${phaseIdParam}' not found`,
      });
      return;
    }

    // Validation
    if (
      name !== undefined &&
      (typeof name !== 'string' || !name.trim() || name.trim().length > 200)
    ) {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: name must be a non-empty string max 200 characters',
      });
      return;
    }

    if (tier !== undefined && (typeof tier !== 'number' || ![1, 2, 3].includes(tier))) {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: tier must be a number between 1 and 3',
      });
      return;
    }

    if (active !== undefined && typeof active !== 'boolean') {
      res.status(400).json({
        success: false,
        message: 'Invalid phase data: active must be a boolean',
      });
      return;
    }

    if (
      relatedContent !== undefined &&
      (!Array.isArray(relatedContent) ||
        relatedContent.length > 50 ||
        !relatedContent.every((item) => typeof item === 'string' && item.trim().length <= 200))
    ) {
      res.status(400).json({
        success: false,
        message:
          'Invalid phase data: relatedContent must be an array of max 50 strings (max 200 chars each)',
      });
      return;
    }

    const currentPhase = phases[targetIndex];
    const user = getAdminUser(req);
    const timestamp = new Date().toISOString();

    let newActivatedAt = currentPhase.activatedAt;
    if (active === true && !currentPhase.active) {
      newActivatedAt = timestamp;
    } else if (active === false) {
      newActivatedAt = null;
    }

    const updatedPhase: Phase = {
      ...currentPhase,
      name: name !== undefined ? name.trim() : currentPhase.name,
      tier: tier !== undefined ? tier : currentPhase.tier,
      active: active !== undefined ? active : currentPhase.active,
      relatedContent: relatedContent !== undefined ? relatedContent : currentPhase.relatedContent,
      activatedAt: newActivatedAt,
      lastModifiedBy: user,
    };

    phases[targetIndex] = updatedPhase;
    await savePhasesToStore(phases);
    await logPhaseChange(user, 'UPDATE_PHASE', phaseIdParam, { updates: req.body });

    res.json({
      success: true,
      message: `Phase ${phaseIdParam} updated successfully`,
      phase: updatedPhase,
    });
  } catch (error) {
    console.error(`Error in PUT /api/admin/phases/${req.params.phaseId}:`, error);
    res.status(500).json({ success: false, message: 'Failed to update phase' });
  }
});

/**
 * DELETE /api/admin/phases/:phaseId/deactivate
 * Deactivates/re-locks a phase.
 */
router.delete(
  '/phases/:phaseId/deactivate',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const phaseIdParam = Array.isArray(req.params.phaseId)
        ? req.params.phaseId[0]
        : req.params.phaseId;

      if (
        typeof phaseIdParam !== 'string' ||
        !phaseIdParam.trim() ||
        phaseIdParam.trim().length > 100
      ) {
        res.status(400).json({
          success: false,
          message: 'Invalid phase data: phaseId parameter length exceeds allowable limit',
        });
        return;
      }

      const phases = await getPhasesFromStore();
      const targetIndex = phases.findIndex((p) => p.id === phaseIdParam);

      if (targetIndex === -1) {
        res.status(400).json({
          success: false,
          message: `Invalid phase data: Phase with id '${phaseIdParam}' not found`,
        });
        return;
      }

      const user = getAdminUser(req);

      phases[targetIndex] = {
        ...phases[targetIndex],
        active: false,
        lastModifiedBy: user,
      };

      await savePhasesToStore(phases);
      await logPhaseChange(user, 'DEACTIVATE_PHASE', phaseIdParam, {});

      res.json({
        success: true,
        message: `Phase ${phaseIdParam} deactivated successfully`,
        phase: phases[targetIndex],
      });
    } catch (error) {
      console.error(`Error in DELETE /api/admin/phases/${req.params.phaseId}/deactivate:`, error);
      res.status(500).json({ success: false, message: 'Failed to deactivate phase' });
    }
  }
);

/**
 * GET /api/admin/dashboard-config
 * Returns all dashboard modules configuration.
 */
router.get('/dashboard-config', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const config = await getDashboardConfig();
    res.json(config);
  } catch (error) {
    console.error('Error in GET /api/admin/dashboard-config:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard config' });
  }
});

const ALLOWED_MODULE_STATUSES = ['active', 'locked', 'offline'];

/**
 * POST /api/admin/dashboard-config
 * Updates a specific module status on the surveillance dashboard.
 */
router.post('/dashboard-config', adminAuth, async (req: Request, res: Response): Promise<void> => {
  const { id, status } = req.body || {};
  if (typeof id !== 'string' || !id.trim() || typeof status !== 'string' || !status.trim()) {
    res
      .status(400)
      .json({ success: false, message: 'Module id and status are required non-empty strings' });
    return;
  }

  const cleanId = id.trim();
  if (cleanId.length > 100) {
    res.status(400).json({
      success: false,
      message: 'Module id length exceeds allowable limit',
    });
    return;
  }
  const cleanStatus = status.trim().toLowerCase();

  if (!ALLOWED_MODULE_STATUSES.includes(cleanStatus)) {
    res.status(400).json({
      success: false,
      message: "Invalid status value. Must be 'active', 'locked', or 'offline'",
    });
    return;
  }

  try {
    const updated = await updateDashboardConfig(cleanId, cleanStatus);
    if (!updated) {
      res.status(400).json({
        success: false,
        message: `Module with id '${cleanId}' not found`,
      });
      return;
    }
    const adminUser = getAdminUser(req);
    await logPhaseChange(adminUser, 'UPDATE_DASHBOARD_MODULE', cleanId, { status: cleanStatus });
    res.json({ success: true, message: `Module ${cleanId} updated to ${cleanStatus}` });
  } catch (error) {
    console.error('Error in POST /api/admin/dashboard-config:', error);
    res.status(500).json({ success: false, message: 'Failed to update dashboard config' });
  }
});

/**
 * POST /api/admin/dashboard-config/all
 * Updates all modules on the surveillance dashboard to a given status.
 */
router.post(
  '/dashboard-config/all',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const { status } = req.body || {};
    if (typeof status !== 'string' || !status.trim()) {
      res.status(400).json({ success: false, message: 'status is required as a non-empty string' });
      return;
    }

    const cleanStatus = status.trim().toLowerCase();
    if (!ALLOWED_MODULE_STATUSES.includes(cleanStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid status value. Must be 'active', 'locked', or 'offline'",
      });
      return;
    }

    try {
      await updateAllDashboardConfig(cleanStatus);
      const adminUser = getAdminUser(req);
      await logPhaseChange(adminUser, 'UPDATE_ALL_DASHBOARD_MODULES', 'all', {
        status: cleanStatus,
      });
      res.json({ success: true, message: `All modules updated to ${cleanStatus}` });
    } catch (error) {
      console.error('Error in POST /api/admin/dashboard-config/all:', error);
      res.status(500).json({ success: false, message: 'Failed to update all dashboard configs' });
    }
  }
);

const ALLOWED_MAINTENANCE_KEYS = ['global', 'studio', 'mltk'];

/**
 * GET /api/admin/maintenance-config
 * Returns current maintenance flags for global, studio, and mltk.
 */
router.get(
  '/maintenance-config',
  adminAuth,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const config = await getMaintenanceConfig();
      res.json(config);
    } catch {
      res.status(500).json({ error: 'Failed to fetch maintenance config' });
    }
  }
);

/**
 * POST /api/admin/maintenance-config
 * Updates maintenance mode for a specific key ('global', 'studio', or 'mltk').
 */
router.post(
  '/maintenance-config',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const { key, value } = req.body || {};
    if (typeof key !== 'string' || !ALLOWED_MAINTENANCE_KEYS.includes(key.trim())) {
      res.status(400).json({ error: "Invalid key. Must be 'global', 'studio', or 'mltk'" });
      return;
    }
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Value must be a boolean' });
      return;
    }

    const cleanKey = key.trim();
    try {
      await updateMaintenanceConfig(cleanKey, value);
      const app = req.app as unknown as {
        setInMemoryMaintenanceFlag?: (key: string, value: boolean) => void;
      };
      if (typeof app.setInMemoryMaintenanceFlag === 'function') {
        app.setInMemoryMaintenanceFlag(cleanKey, value);
      }
      const adminUser = getAdminUser(req);
      await logPhaseChange(adminUser, 'UPDATE_MAINTENANCE_CONFIG', cleanKey, {
        key: cleanKey,
        value,
      });
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to update maintenance config' });
    }
  }
);

/**
 * POST /api/admin/maintenance-config/all
 * Updates maintenance mode for all keys simultaneously.
 */
router.post(
  '/maintenance-config/all',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const { value } = req.body || {};
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Value must be a boolean' });
      return;
    }

    try {
      await updateAllMaintenanceConfig(value);
      const app = req.app as unknown as {
        setAllInMemoryMaintenanceFlags?: (value: boolean) => void;
      };
      if (typeof app.setAllInMemoryMaintenanceFlags === 'function') {
        app.setAllInMemoryMaintenanceFlags(value);
      }
      const adminUser = getAdminUser(req);
      await logPhaseChange(adminUser, 'UPDATE_ALL_MAINTENANCE_CONFIG', 'all', { value });
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to update all maintenance configs' });
    }
  }
);

const INVALID_PARCEL_MESSAGE =
  'Check the parcel: hub must be a whole number from 1 to 380, door must be 0, 00 or 1 to 36, ' +
  'and sender (up to 80 characters), title (up to 120) and parcel text (up to 5000) must all be ' +
  'filled in.';
const TAKEN_PARCEL_MESSAGE =
  'That address already has a parcel. Choose a different hub or door, or edit the parcel already there.';
const MISSING_PARCEL_MESSAGE =
  'There is no parcel at that address any more. Refresh the list to see what is there.';

// Only the error name is logged: messages could quote a parcel's address or contents.
// A failed change may still have been stored, so the owner looks before repeating it.
const parcelStorageFailed = (res: Response, action: string, error: unknown): void => {
  console.error(
    `Biribi parcel ${action} failed:`,
    error instanceof Error ? error.name : 'UnknownError'
  );
  res.status(503).json({
    success: false,
    message:
      action === 'list'
        ? 'Parcel storage is not available. Try again in a few minutes.'
        : 'Parcel storage did not answer, so the change may or may not have been made. Refresh and ' +
          'check the list first, then try again if the change is missing.',
  });
};

/**
 * GET /api/admin/biribi-parcels
 * Every Biribi locker parcel, switched on or off, with how often each was opened.
 */
router.get('/biribi-parcels', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    res.json({ success: true, parcels: await listParcels() });
  } catch (error) {
    parcelStorageFailed(res, 'list', error);
  }
});

/**
 * POST /api/admin/biribi-parcels
 * Puts a new parcel in an empty locker. Audit entries hold the address id only.
 */
router.post('/biribi-parcels', adminAuth, async (req: Request, res: Response): Promise<void> => {
  const parcel = parseParcel(req.body);
  if (!parcel) {
    res.status(400).json({ success: false, message: INVALID_PARCEL_MESSAGE });
    return;
  }

  try {
    const result = await createParcel(parcel);
    if (result !== 'ok') {
      const message =
        result === 'taken'
          ? TAKEN_PARCEL_MESSAGE
          : 'All 200 parcel spaces are used. Delete a parcel before adding another.';
      res.status(409).json({ success: false, message });
      return;
    }
    const id = toId(parcel);
    await logPhaseChange(getAdminUser(req), 'CREATE_BIRIBI_PARCEL', id);
    res.status(201).json({ success: true, id });
  } catch (error) {
    parcelStorageFailed(res, 'create', error);
  }
});

/**
 * PUT /api/admin/biribi-parcels/:id
 * Replaces a parcel, moving it if the hub or door changed.
 */
router.put('/biribi-parcels/:id', adminAuth, async (req: Request, res: Response): Promise<void> => {
  const parcel = parseParcel(req.body);
  if (!parcel) {
    res.status(400).json({ success: false, message: INVALID_PARCEL_MESSAGE });
    return;
  }

  const oldId = String(req.params.id);
  try {
    const result = await updateParcel(oldId, parcel);
    if (result === 'missing') {
      res.status(404).json({ success: false, message: MISSING_PARCEL_MESSAGE });
      return;
    }
    if (result === 'taken') {
      res.status(409).json({ success: false, message: TAKEN_PARCEL_MESSAGE });
      return;
    }
    const id = toId(parcel);
    await logPhaseChange(
      getAdminUser(req),
      'UPDATE_BIRIBI_PARCEL',
      oldId,
      id === oldId ? {} : { movedTo: id }
    );
    res.json({ success: true, id });
  } catch (error) {
    parcelStorageFailed(res, 'update', error);
  }
});

/**
 * DELETE /api/admin/biribi-parcels/:id
 */
router.delete(
  '/biribi-parcels/:id',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    try {
      if (!(await deleteParcel(id))) {
        res.status(404).json({ success: false, message: MISSING_PARCEL_MESSAGE });
        return;
      }
      await logPhaseChange(getAdminUser(req), 'DELETE_BIRIBI_PARCEL', id);
      res.json({ success: true });
    } catch (error) {
      parcelStorageFailed(res, 'delete', error);
    }
  }
);

/**
 * GET /api/admin/emails
 * Returns all collected emails with metadata (timestamp, source, phase, status).
 */
router.get('/emails', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const rawEmails = await getAllEmails();
    const phases = await getPhasesFromStore();
    const activePhase = phases.find((p) => p.active);
    const activePhaseId = activePhase ? activePhase.id : 'unknown';

    const emails = rawEmails.map((e) => ({
      email: e.email,
      collectedAt: e.timestamp,
      source: e.source,
      phase: activePhaseId,
      status: e.status || 'pending',
    }));

    res.json({
      success: true,
      count: emails.length,
      emails,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/emails:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch collected emails' });
  }
});

/**
 * Helper to sanitize CSV cells against CSV Formula Injection (CWE-1236).
 * Strips embedded newlines and prepends a single quote `'` if the value starts with formula trigger characters (=, +, -, @, \t, \r).
 */
const sanitizeCsvCell = (val: unknown): string => {
  const str = String(val ?? '').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
};

/**
 * GET /api/admin/emails/export
 * Returns CSV file download of all emails.
 */
router.get('/emails/export', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawEmails = await getAllEmails();
    const phases = await getPhasesFromStore();
    const activePhase = phases.find((p) => p.active);
    const activePhaseId = activePhase ? activePhase.id : 'unknown';

    const header = ['Email', 'Collected At', 'Source Phase', 'Status'];
    const rows = rawEmails.map((e) => [
      sanitizeCsvCell(e.email),
      sanitizeCsvCell(e.timestamp),
      sanitizeCsvCell(e.source || activePhaseId),
      sanitizeCsvCell(e.status || 'pending'),
    ]);

    const csvContent = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const adminUser = getAdminUser(req);
    await logPhaseChange(adminUser, 'EXPORT_EMAILS', 'emails', {
      count: rawEmails.length,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="collected_emails.csv"');
    res.status(200).send(csvContent);
  } catch (error) {
    console.error('Error in GET /api/admin/emails/export:', error);
    res.status(500).json({ success: false, message: 'Failed to export emails CSV' });
  }
});

/**
 * POST /api/admin/emails/clear
 * Clears all email data (requires confirm parameter, e.g. ?confirm=true or { confirm: true }).
 */
router.post('/emails/clear', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const confirmQuery = req.query.confirm === 'true' || req.query.confirm === '1';
    const confirmBody = req.body && (req.body.confirm === true || req.body.confirm === 'true');

    if (!confirmQuery && !confirmBody) {
      res.status(400).json({
        success: false,
        message: 'Confirmation parameter required (e.g. ?confirm=true or { "confirm": true })',
      });
      return;
    }

    const previousEmails = await getAllEmails();
    const count = previousEmails.length;

    await clearAllEmails();

    const adminUser = getAdminUser(req);
    await logPhaseChange(adminUser, 'CLEAR_EMAILS', 'emails', {
      clearedCount: count,
    });

    res.json({
      success: true,
      message: `Successfully cleared ${count} email record(s).`,
      clearedCount: count,
    });
  } catch (error) {
    console.error('Error in POST /api/admin/emails/clear:', error);
    res.status(500).json({ success: false, message: 'Failed to clear email data' });
  }
});

/** Masks an address for the audit log, e.g. "jane@example.com" -> "j***@example.com". */
const maskEmail = (email: string): string => {
  const at = email.lastIndexOf('@');
  if (at <= 0) return '***';
  return email[0] + '***' + email.slice(at);
};

/**
 * POST /api/admin/emails/delete
 * Erases one address for a data deletion request: removes every captured record of it, and asks
 * MailerLite to forget the subscriber (GDPR erasure) when MailerLite is configured.
 * Body: { email: string }
 */
router.post('/emails/delete', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const raw = req.body && req.body.email;
    const email = typeof raw === 'string' ? raw.trim() : '';
    if (!email || email.length > 254 || !email.includes('@')) {
      res.status(400).json({ success: false, message: 'A valid email address is required' });
      return;
    }

    const removedCount = await deleteEmail(email);
    const wheelOutcomeRemoved = await deleteWheelOutcome(email);
    const mailerlite = await forgetMailerLiteSubscriber(email);

    const adminUser = getAdminUser(req);
    await logPhaseChange(adminUser, 'DELETE_EMAIL', 'emails', {
      email: maskEmail(email),
      removedCount,
      wheelOutcomeRemoved,
      mailerlite,
    });

    res.json({ success: true, removedCount, mailerlite });
  } catch (error) {
    console.error('Error in POST /api/admin/emails/delete:', error);
    res.status(500).json({ success: false, message: 'Failed to delete email address' });
  }
});

/**
 * GET /api/admin/emails/stats
 * Returns email collection statistics (total, by phase/source, by date).
 */
router.get('/emails/stats', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const rawEmails = await getAllEmails();

    const bySource: Record<string, number> = {};
    const byDate: Record<string, number> = {};
    const byStatus: Record<string, number> = {
      pending: 0,
      verified: 0,
      bounced: 0,
    };

    rawEmails.forEach((e) => {
      const sourceKey = e.source || 'unknown';
      bySource[sourceKey] = (bySource[sourceKey] || 0) + 1;

      const dateKey = e.timestamp ? e.timestamp.split('T')[0] : 'unknown';
      byDate[dateKey] = (byDate[dateKey] || 0) + 1;

      const statusKey = e.status || 'pending';
      byStatus[statusKey] = (byStatus[statusKey] || 0) + 1;
    });

    res.json({
      success: true,
      total: rawEmails.length,
      byPhase: bySource,
      bySource,
      byDate,
      byStatus,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/emails/stats:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate email stats' });
  }
});

/**
 * Validate SystemConfig object for PUT updates.
 */
const validateSystemConfig = (body: unknown): { isValid: boolean; error?: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { isValid: false, error: 'Configuration must be an object' };
  }

  const reqObj = body as Record<string, unknown>;
  if (typeof reqObj.emergencyLockdown !== 'boolean') {
    reqObj.emergencyLockdown = false;
  }
  const requiredBooleanKeys: (keyof SystemConfig)[] = [
    'maintenanceMode',
    'publicSiteEnabled',
    'adminPanelEnabled',
    'allowEmailCollection',
    'emailNotificationEnabled',
    'emergencyLockdown',
  ];

  for (const key of requiredBooleanKeys) {
    if (typeof reqObj[key] !== 'boolean') {
      return { isValid: false, error: `'${key}' must be a boolean` };
    }
  }

  if (
    typeof reqObj.maxConcurrentSessions !== 'number' ||
    !Number.isInteger(reqObj.maxConcurrentSessions) ||
    reqObj.maxConcurrentSessions <= 0 ||
    reqObj.maxConcurrentSessions > 1000
  ) {
    return {
      isValid: false,
      error: "'maxConcurrentSessions' must be a positive integer between 1 and 1000",
    };
  }

  if (
    typeof reqObj.sessionTimeout !== 'number' ||
    !Number.isInteger(reqObj.sessionTimeout) ||
    reqObj.sessionTimeout <= 0 ||
    reqObj.sessionTimeout > 10080
  ) {
    return {
      isValid: false,
      error: "'sessionTimeout' must be a positive integer between 1 and 10080 minutes (7 days)",
    };
  }

  return { isValid: true };
};

/**
 * GET /api/admin/config
 * Returns current sanitized system configuration.
 */
router.get('/config', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const config = await getConfigFromStore();
    res.json({
      success: true,
      config,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/config:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch system config' });
  }
});

/**
 * PUT /api/admin/config
 * Updates system configuration (requires full valid config object).
 */
router.put('/config', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = validateSystemConfig(req.body);
    if (!validation.isValid) {
      res.status(400).json({
        success: false,
        message: `Invalid configuration: ${validation.error}`,
      });
      return;
    }

    const newConfig: SystemConfig = {
      maintenanceMode: req.body.maintenanceMode,
      publicSiteEnabled: req.body.publicSiteEnabled,
      adminPanelEnabled: req.body.adminPanelEnabled,
      allowEmailCollection: req.body.allowEmailCollection,
      emailNotificationEnabled: req.body.emailNotificationEnabled,
      maxConcurrentSessions: req.body.maxConcurrentSessions,
      sessionTimeout: req.body.sessionTimeout,
      emergencyLockdown: req.body.emergencyLockdown,
    };

    const adminUser = getAdminUser(req);

    await saveConfigToStore(newConfig);
    await logPhaseChange(adminUser, 'UPDATE_SYSTEM_CONFIG', 'system_config', { config: newConfig });

    res.json({
      success: true,
      message: 'System configuration updated successfully',
      config: newConfig,
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/config:', error);
    res.status(500).json({ success: false, message: 'Failed to update system config' });
  }
});

/**
 * GET /api/admin/maintenance
 * Returns system health status and maintenance mode status.
 */
router.get('/maintenance', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const config = await getConfigFromStore();
    const redisStatus = isRedisAvailable() ? 'connected' : 'fallback (in-memory)';

    res.json({
      success: true,
      status: 'healthy',
      maintenanceMode: config.maintenanceMode,
      publicSiteEnabled: config.publicSiteEnabled,
      adminPanelEnabled: config.adminPanelEnabled,
      storageBackend: redisStatus,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error in GET /api/admin/maintenance:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch maintenance health status' });
  }
});

/**
 * POST /api/admin/maintenance/toggle
 * Enable or disable maintenance mode.
 */
router.post(
  '/maintenance/toggle',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (req.body && 'enabled' in req.body && typeof req.body.enabled !== 'boolean') {
        res
          .status(400)
          .json({ success: false, message: "'enabled' must be a boolean if provided" });
        return;
      }
      const currentConfig = await getConfigFromStore();
      const nextState =
        typeof req.body?.enabled === 'boolean' ? req.body.enabled : !currentConfig.maintenanceMode;

      const updatedConfig: SystemConfig = {
        ...currentConfig,
        maintenanceMode: nextState,
      };

      const adminUser = getAdminUser(req);

      await saveConfigToStore(updatedConfig);
      await logPhaseChange(adminUser, 'TOGGLE_MAINTENANCE', 'system_config', {
        maintenanceMode: nextState,
      });

      res.json({
        success: true,
        message: `Maintenance mode ${nextState ? 'enabled' : 'disabled'} successfully`,
        maintenanceMode: nextState,
        config: updatedConfig,
      });
    } catch (error) {
      console.error('Error in POST /api/admin/maintenance/toggle:', error);
      res.status(500).json({ success: false, message: 'Failed to toggle maintenance mode' });
    }
  }
);

/**
 * GET /api/admin/audit-logs
 * Returns the last 20 audit log entries.
 */
router.get('/audit-logs', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    let logs: Array<{
      timestamp: string;
      adminUser: string;
      action: string;
      phaseId: string;
      details: Record<string, unknown>;
    }> = [];

    if (isRedisAvailable()) {
      try {
        const rawLogs = await redis.lrange('admin:audit_logs', 0, 19);
        if (rawLogs && rawLogs.length > 0) {
          logs = rawLogs.map((item) =>
            typeof item === 'string'
              ? JSON.parse(item)
              : (item as {
                  timestamp: string;
                  adminUser: string;
                  action: string;
                  phaseId: string;
                  details: Record<string, unknown>;
                })
          );
        }
      } catch (err) {
        console.error('Failed to fetch audit logs from Redis:', err);
      }
    }

    if (logs.length === 0) {
      logs = inMemoryAuditLogs.slice(0, 20);
    }

    res.json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/audit-logs:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});

/**
 * Validate Announcement request body.
 */
const validateAnnouncementBody = (body: unknown): { isValid: boolean; error?: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { isValid: false, error: 'Request body must be an object' };
  }
  const obj = body as Record<string, unknown>;
  if (typeof obj.title !== 'string' || !obj.title.trim()) {
    return { isValid: false, error: "'title' is required and must be a non-empty string" };
  }
  if (obj.title.length > 200) {
    return { isValid: false, error: "'title' length exceeds maximum limit of 200 characters" };
  }
  if (typeof obj.content !== 'string' || !obj.content.trim()) {
    return { isValid: false, error: "'content' is required and must be a non-empty string" };
  }
  if (obj.content.length > 5000) {
    return { isValid: false, error: "'content' length exceeds maximum limit of 5000 characters" };
  }
  if (obj.active !== undefined && typeof obj.active !== 'boolean') {
    return { isValid: false, error: "'active' must be a boolean" };
  }
  if (obj.scheduledAt !== null && obj.scheduledAt !== undefined) {
    if (
      typeof obj.scheduledAt !== 'string' ||
      obj.scheduledAt.length > 50 ||
      isNaN(Date.parse(obj.scheduledAt))
    ) {
      return { isValid: false, error: "'scheduledAt' must be a valid ISO date string or null" };
    }
  }
  return { isValid: true };
};

/**
 * GET /api/admin/announcements
 * Returns all ARG announcements.
 */
router.get('/announcements', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const announcements = await getAnnouncementsFromStore();
    res.json({
      success: true,
      announcements,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/announcements:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch announcements' });
  }
});

/**
 * POST /api/admin/announcements
 * Creates a new ARG narrative announcement.
 */
router.post('/announcements', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = validateAnnouncementBody(req.body);
    if (!validation.isValid) {
      res.status(400).json({ success: false, message: validation.error });
      return;
    }

    const announcements = await getAnnouncementsFromStore();
    const now = new Date().toISOString();
    const adminUser = getAdminUser(req);

    const newAnnouncement: Announcement = {
      id: `announcement-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: req.body.title.trim(),
      content: req.body.content.trim(),
      active: typeof req.body.active === 'boolean' ? req.body.active : true,
      scheduledAt: req.body.scheduledAt || null,
      createdAt: now,
      updatedAt: now,
      author: adminUser,
    };

    announcements.unshift(newAnnouncement);
    await saveAnnouncementsToStore(announcements);

    await logPhaseChange(adminUser, 'CREATE_ANNOUNCEMENT', newAnnouncement.id, {
      title: newAnnouncement.title,
      active: newAnnouncement.active,
      scheduledAt: newAnnouncement.scheduledAt,
    });

    res.status(201).json({
      success: true,
      message: 'Announcement created successfully',
      announcement: newAnnouncement,
    });
  } catch (error) {
    console.error('Error in POST /api/admin/announcements:', error);
    res.status(500).json({ success: false, message: 'Failed to create announcement' });
  }
});

/**
 * PUT /api/admin/announcements/:id
 * Updates an existing ARG announcement.
 */
router.put('/announcements/:id', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (typeof idParam !== 'string' || !idParam.trim() || idParam.trim().length > 100) {
      res.status(400).json({ success: false, message: 'Invalid announcement id parameter' });
      return;
    }
    const id = idParam.trim();
    const validation = validateAnnouncementBody(req.body);
    if (!validation.isValid) {
      res.status(400).json({ success: false, message: validation.error });
      return;
    }

    const announcements = await getAnnouncementsFromStore();
    const index = announcements.findIndex((a) => a.id === id);

    if (index === -1) {
      res.status(404).json({ success: false, message: 'Announcement not found' });
      return;
    }

    const adminUser = getAdminUser(req);

    const updatedAnnouncement: Announcement = {
      ...announcements[index],
      title: req.body.title.trim(),
      content: req.body.content.trim(),
      active: typeof req.body.active === 'boolean' ? req.body.active : announcements[index].active,
      scheduledAt:
        req.body.scheduledAt !== undefined
          ? req.body.scheduledAt
          : announcements[index].scheduledAt,
      updatedAt: new Date().toISOString(),
      author: adminUser,
    };

    announcements[index] = updatedAnnouncement;
    await saveAnnouncementsToStore(announcements);

    await logPhaseChange(adminUser, 'UPDATE_ANNOUNCEMENT', id, {
      title: updatedAnnouncement.title,
      active: updatedAnnouncement.active,
      scheduledAt: updatedAnnouncement.scheduledAt,
    });

    res.json({
      success: true,
      message: 'Announcement updated successfully',
      announcement: updatedAnnouncement,
    });
  } catch (error) {
    console.error('Error in PUT /api/admin/announcements/:id:', error);
    res.status(500).json({ success: false, message: 'Failed to update announcement' });
  }
});

/**
 * DELETE /api/admin/announcements/:id
 * Deletes an ARG announcement.
 */
router.delete(
  '/announcements/:id',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (typeof idParam !== 'string' || !idParam.trim() || idParam.trim().length > 100) {
        res.status(400).json({ success: false, message: 'Invalid announcement id parameter' });
        return;
      }
      const id = idParam.trim();
      const announcements = await getAnnouncementsFromStore();
      const filtered = announcements.filter((a) => a.id !== id);

      if (filtered.length === announcements.length) {
        res.status(404).json({ success: false, message: 'Announcement not found' });
        return;
      }

      const adminUser = getAdminUser(req);

      await saveAnnouncementsToStore(filtered);
      await logPhaseChange(adminUser, 'DELETE_ANNOUNCEMENT', id, {});

      res.json({
        success: true,
        message: 'Announcement deleted successfully',
        id,
      });
    } catch (error) {
      console.error('Error in DELETE /api/admin/announcements/:id:', error);
      res.status(500).json({ success: false, message: 'Failed to delete announcement' });
    }
  }
);

/**
 * POST /api/admin/announcements/:id/toggle
 * Toggles an announcement's active state.
 */
router.post(
  '/announcements/:id/toggle',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const idParam = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      if (typeof idParam !== 'string' || !idParam.trim() || idParam.trim().length > 100) {
        res.status(400).json({ success: false, message: 'Invalid announcement id parameter' });
        return;
      }
      const id = idParam.trim();
      const announcements = await getAnnouncementsFromStore();
      const item = announcements.find((a) => a.id === id);

      if (!item) {
        res.status(404).json({ success: false, message: 'Announcement not found' });
        return;
      }

      if (req.body && 'active' in req.body && typeof req.body.active !== 'boolean') {
        res.status(400).json({ success: false, message: "'active' must be a boolean if provided" });
        return;
      }

      const nextState = typeof req.body?.active === 'boolean' ? req.body.active : !item.active;
      item.active = nextState;
      item.updatedAt = new Date().toISOString();

      const adminUser = getAdminUser(req);

      await saveAnnouncementsToStore(announcements);
      await logPhaseChange(adminUser, 'TOGGLE_ANNOUNCEMENT', id, { active: nextState });

      res.json({
        success: true,
        message: `Announcement ${nextState ? 'enabled' : 'disabled'} successfully`,
        announcement: item,
      });
    } catch (error) {
      console.error('Error in POST /api/admin/announcements/:id/toggle:', error);
      res.status(500).json({ success: false, message: 'Failed to toggle announcement' });
    }
  }
);

/**
 * POST /api/admin/lockdown/toggle
 * Enable or disable emergency lockdown state.
 */
router.post('/lockdown/toggle', adminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.body && 'enabled' in req.body && typeof req.body.enabled !== 'boolean') {
      res.status(400).json({ success: false, message: "'enabled' must be a boolean if provided" });
      return;
    }
    const currentConfig = await getConfigFromStore();
    const nextState =
      typeof req.body?.enabled === 'boolean' ? req.body.enabled : !currentConfig.emergencyLockdown;

    const updatedConfig: SystemConfig = {
      ...currentConfig,
      emergencyLockdown: nextState,
    };

    const adminUser = getAdminUser(req);

    await saveConfigToStore(updatedConfig);
    await logPhaseChange(adminUser, 'TOGGLE_EMERGENCY_LOCKDOWN', 'system_config', {
      emergencyLockdown: nextState,
    });

    res.json({
      success: true,
      message: `Emergency lockdown ${nextState ? 'enabled' : 'disabled'} successfully`,
      emergencyLockdown: nextState,
      config: updatedConfig,
    });
  } catch (error) {
    console.error('Error in POST /api/admin/lockdown/toggle:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle emergency lockdown' });
  }
});

/**
 * GET /api/admin/radio-unlocks
 * How many readers have tuned Ollie's scanner to the Uncut Puzzle code (early Phase 1.5 access).
 */
router.get('/radio-unlocks', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    res.json({ success: true, stats: await getRadioUnlockStats() });
  } catch (error) {
    console.error('Failed to read radio unlock stats:', error);
    res.status(500).json({ success: false, error: 'Failed to read radio unlock stats' });
  }
});

/**
 * GET /api/admin/reference-guides
 * Lists the studio-built reference guides (admin-only; never shown to artists).
 */
router.get('/reference-guides', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  const dir = resolveReferenceGuidesDir();
  const guides = await Promise.all(
    REFERENCE_GUIDES.map(async (g) => {
      try {
        const stat = await fs.promises.stat(path.join(dir, g.file));
        return { ...g, available: true, bytes: stat.size };
      } catch {
        return { ...g, available: false, bytes: 0 };
      }
    })
  );
  res.json({ success: true, guides });
});

/**
 * GET /api/admin/reference-guides/:file
 * Downloads one reference guide. Only the three known file names are accepted.
 */
router.get(
  '/reference-guides/:file',
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const guide = findReferenceGuide(String(req.params.file));
    if (!guide) {
      res.status(404).json({ success: false, message: 'Unknown reference guide' });
      return;
    }
    const filePath = path.join(resolveReferenceGuidesDir(), guide.file);
    try {
      await fs.promises.access(filePath);
    } catch {
      res.status(404).json({ success: false, message: 'Reference guide has not been built' });
      return;
    }
    await logPhaseChange(getAdminUser(req), 'DOWNLOAD_REFERENCE_GUIDE', 'reference-guides', {
      file: guide.file,
    });
    res.set('Cache-Control', 'no-store');
    res.download(filePath, referenceDownloadName(guide.file));
  }
);

const fileStorageFailed = (res: Response, error: unknown): void => {
  console.error('File storage error:', error instanceof Error ? error.message : error);
  res.status(503).json({
    success: false,
    message: 'File storage did not answer. Refresh the list to see what is stored, then try again.',
  });
};

/** Refuses changes while no storage is connected. */
const requireStorage = (_req: Request, res: Response, next: NextFunction): void => {
  if (!isStorageConnected()) {
    res.status(503).json({
      success: false,
      message: 'File storage is not connected. Add UPSTASH_BLOB_TOKEN in Render first.',
    });
    return;
  }
  next();
};

/** Refuses unknown file names, and changes while no storage is connected. */
const requireZineSlot = (req: Request, res: Response, next: NextFunction): void => {
  if (!findZineFile(String(req.params.file))) {
    res.status(404).json({ success: false, message: 'Unknown zine file' });
    return;
  }
  requireStorage(req, res, next);
};

const readUpload = (req: Request, res: Response, next: NextFunction): void => {
  express.raw({ type: () => true, limit: MAX_FILE_BYTES })(req, res, (error?: unknown) => {
    if (!error) {
      next();
      return;
    }
    const tooLarge = (error as { type?: string }).type === 'entity.too.large';
    res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge
        ? `That file is too big. The limit is ${MAX_FILE_BYTES / (1024 * 1024)} MB.`
        : 'The upload did not arrive in one piece. Try again.',
    });
  });
};

/**
 * GET /api/admin/zine-files
 * The finished zine downloads, and whether each is in private storage.
 */
router.get('/zine-files', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  const connected = isStorageConnected();
  try {
    const files = await Promise.all(
      ZINE_FILES.map(async (f) => {
        const info = connected ? await getStoredFileInfo(f) : null;
        return { file: f.file, title: f.title, stored: Boolean(info), ...info };
      })
    );
    res.json({ success: true, connected, files });
  } catch (error) {
    fileStorageFailed(res, error);
  }
});

/**
 * PUT /api/admin/zine-files/:file
 * Stores or replaces a finished download. The body is the file itself.
 */
router.put(
  '/zine-files/:file',
  adminAuth,
  requireZineSlot,
  readUpload,
  async (req: Request, res: Response): Promise<void> => {
    const zineFile = findZineFile(String(req.params.file))!;
    if (!Buffer.isBuffer(req.body) || !zineFile.matches(req.body)) {
      const kind = path.extname(zineFile.file).slice(1).toUpperCase();
      res.status(400).json({ success: false, message: `That is not a ${kind} file.` });
      return;
    }
    try {
      await saveStoredFile(zineFile, req.body);
      await logPhaseChange(getAdminUser(req), 'UPLOAD_ZINE_FILE', zineFile.file, {
        bytes: req.body.length,
      });
      res.json({ success: true });
    } catch (error) {
      fileStorageFailed(res, error);
    }
  }
);

/**
 * DELETE /api/admin/zine-files/:file
 */
router.delete(
  '/zine-files/:file',
  adminAuth,
  requireZineSlot,
  async (req: Request, res: Response): Promise<void> => {
    const zineFile = findZineFile(String(req.params.file))!;
    try {
      await deleteStoredFile(zineFile);
      await logPhaseChange(getAdminUser(req), 'DELETE_ZINE_FILE', zineFile.file);
      res.json({ success: true });
    } catch (error) {
      fileStorageFailed(res, error);
    }
  }
);

const MISSING_FILE_MESSAGE = 'That file is no longer there. Refresh the list.';
const INVALID_FILE_MESSAGE =
  'Check the file details: a title (up to 80 characters), a web address of small letters, numbers ' +
  'and hyphens, and a phase.';

/**
 * GET /api/admin/extra-files
 * Every file added from the admin panel, and the phases one can open in.
 */
router.get('/extra-files', adminAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    res.json({
      success: true,
      connected: isStorageConnected(),
      files: await listExtraFiles(),
      phases: MLTK_PHASES.map(({ id, name }) => ({ id, name })),
    });
  } catch (error) {
    fileStorageFailed(res, error);
  }
});

/**
 * POST /api/admin/extra-files
 * Claims a web address and saves the details. The file itself follows in PUT .../content.
 */
router.post(
  '/extra-files',
  adminAuth,
  requireStorage,
  async (req: Request, res: Response): Promise<void> => {
    const name = parseFileName(req.body?.name);
    const details = parseFileDetails(req.body);
    if (!name || !details) {
      res.status(400).json({ success: false, message: INVALID_FILE_MESSAGE });
      return;
    }
    try {
      const result = await createExtraFile(name, details);
      if (result !== 'ok') {
        const message =
          result === 'taken'
            ? 'Another file already has that web address.'
            : 'All 100 file spaces are used. Delete a file before adding another.';
        res.status(409).json({ success: false, message });
        return;
      }
      await logPhaseChange(getAdminUser(req), 'CREATE_EXTRA_FILE', name);
      res.status(201).json({ success: true, name });
    } catch (error) {
      fileStorageFailed(res, error);
    }
  }
);

/**
 * PUT /api/admin/extra-files/:name
 * Changes a file's details. Its web address never changes, so printed links keep working.
 */
router.put('/extra-files/:name', adminAuth, async (req: Request, res: Response): Promise<void> => {
  const name = String(req.params.name);
  const details = parseFileDetails(req.body);
  if (!details) {
    res.status(400).json({ success: false, message: INVALID_FILE_MESSAGE });
    return;
  }
  try {
    if (!(await updateExtraFile(name, details))) {
      res.status(404).json({ success: false, message: MISSING_FILE_MESSAGE });
      return;
    }
    await logPhaseChange(getAdminUser(req), 'UPDATE_EXTRA_FILE', name, {
      phase: details.phase,
      access: details.access,
      active: details.active,
    });
    res.json({ success: true, name });
  } catch (error) {
    fileStorageFailed(res, error);
  }
});

/**
 * PUT /api/admin/extra-files/:name/content
 * Stores or replaces the file itself. The body is the file.
 */
router.put(
  '/extra-files/:name/content',
  adminAuth,
  requireStorage,
  readUpload,
  async (req: Request, res: Response): Promise<void> => {
    const name = String(req.params.name);
    try {
      if (!(await findExtraFile(name))) {
        res.status(404).json({ success: false, message: MISSING_FILE_MESSAGE });
        return;
      }
      if (!Buffer.isBuffer(req.body) || !matchesFileType(name, req.body)) {
        const kind = path.extname(name).slice(1).toUpperCase();
        res.status(400).json({ success: false, message: `That is not a ${kind} file.` });
        return;
      }
      await saveStoredFile(storedFileFor(name), req.body);
      await updateExtraFile(name, {
        bytes: req.body.length,
        uploadedAt: new Date().toISOString(),
      });
      await logPhaseChange(getAdminUser(req), 'UPLOAD_EXTRA_FILE', name, {
        bytes: req.body.length,
      });
      res.json({ success: true, name });
    } catch (error) {
      fileStorageFailed(res, error);
    }
  }
);

/**
 * DELETE /api/admin/extra-files/:name
 */
router.delete(
  '/extra-files/:name',
  adminAuth,
  requireStorage,
  async (req: Request, res: Response): Promise<void> => {
    const name = String(req.params.name);
    try {
      if (!(await findExtraFile(name))) {
        res.status(404).json({ success: false, message: MISSING_FILE_MESSAGE });
        return;
      }
      // The file goes first: if this stops half-way, the entry is still listed to delete again.
      await deleteStoredFile(storedFileFor(name));
      await deleteExtraFile(name);
      await logPhaseChange(getAdminUser(req), 'DELETE_EXTRA_FILE', name);
      res.json({ success: true });
    } catch (error) {
      fileStorageFailed(res, error);
    }
  }
);

/**
 * POST /api/admin/logout
 * Logs out the admin user and clears the session cookie.
 */
router.post('/logout', async (req: Request, res: Response): Promise<void> => {
  const token = extractSessionToken(req);
  if (token) {
    await destroyAdminSession(token);
  }
  res.clearCookie('admin_session', { path: '/' });
  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

export default router;
