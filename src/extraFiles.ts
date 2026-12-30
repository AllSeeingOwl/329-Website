import { MLTK_PHASES } from '../db';
import { StoredFile, isJpg, isMp3, isMp4, isPdf, isPng, isWav, isWebp, isZip } from './fileStorage';
import { createHashStore } from './hashStore';

/**
 * Files the owner adds from the admin panel, served at /files/<name>. Details are kept in the Redis
 * hash `files:extra` (field = name) and the bytes in private storage under `files/<name>`.
 * src/phaseAccess.ts decides who may open one.
 */

const FILE_TYPES: Record<string, { contentType: string; matches: (body: Buffer) => boolean }> = {
  pdf: { contentType: 'application/pdf', matches: isPdf },
  zip: { contentType: 'application/zip', matches: isZip },
  png: { contentType: 'image/png', matches: isPng },
  jpg: { contentType: 'image/jpeg', matches: isJpg },
  webp: { contentType: 'image/webp', matches: isWebp },
  mp3: { contentType: 'audio/mpeg', matches: isMp3 },
  wav: { contentType: 'audio/wav', matches: isWav },
  m4a: { contentType: 'audio/mp4', matches: isMp4 },
  mp4: { contentType: 'video/mp4', matches: isMp4 },
};

export interface ExtraFileDetails {
  title: string;
  /** The phase it opens in. It stays open in later phases. */
  phase: string;
  access: 'zine' | 'anyone';
  /** Shown on the download page once open. */
  listed: boolean;
  active: boolean;
}

export interface ExtraFile extends ExtraFileDetails {
  name: string;
  /** Set once the file itself has been stored. */
  bytes: number;
  uploadedAt: string | null;
}

const FILES_KEY = 'files:extra';
const MAX_FILES = 100;
const MAX_TITLE = 80;
const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.([a-z0-9]+)$/;
const MAX_NAME = 70;

const { getStore, reset } = createHashStore('Extra files');

const typeOf = (name: string) => FILE_TYPES[name.slice(name.lastIndexOf('.') + 1)];

export const parseFileName = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > MAX_NAME) return null;
  const match = NAME_PATTERN.exec(value);
  return match && Object.hasOwn(FILE_TYPES, match[1]) ? value : null;
};

export const parseFileDetails = (body: unknown): ExtraFileDetails | null => {
  if (!body || typeof body !== 'object') return null;
  const { title, phase, access, listed, active } = body as Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > MAX_TITLE) return null;
  if (typeof phase !== 'string' || !MLTK_PHASES.some((p) => p.id === phase)) return null;
  if (access !== 'zine' && access !== 'anyone') return null;
  if (typeof listed !== 'boolean' || typeof active !== 'boolean') return null;
  return { title: title.trim(), phase, access, listed, active };
};

export const storedFileFor = (name: string): StoredFile => ({
  key: `files/${name}`,
  contentType: typeOf(name).contentType,
});

export const matchesFileType = (name: string, body: Buffer): boolean => typeOf(name).matches(body);

// The Upstash client may hand back stored JSON already parsed.
const decode = (raw: unknown): ExtraFile =>
  (typeof raw === 'string' ? JSON.parse(raw) : raw) as ExtraFile;

export const listExtraFiles = async (): Promise<ExtraFile[]> =>
  Object.values((await getStore().hgetall(FILES_KEY)) ?? {})
    .map(decode)
    .sort((a, b) => a.title.localeCompare(b.title) || a.name.localeCompare(b.name));

export const findExtraFile = async (name: string): Promise<ExtraFile | null> => {
  const raw = await getStore().hget(FILES_KEY, name);
  return raw ? decode(raw) : null;
};

export const createExtraFile = async (
  name: string,
  details: ExtraFileDetails
): Promise<'ok' | 'taken' | 'full'> => {
  const store = getStore();
  if ((await store.hlen(FILES_KEY)) >= MAX_FILES) {
    return (await store.hget(FILES_KEY, name)) ? 'taken' : 'full';
  }
  const file: ExtraFile = { ...details, name, bytes: 0, uploadedAt: null };
  return (await store.hsetnx(FILES_KEY, name, JSON.stringify(file))) ? 'ok' : 'taken';
};

/** Changes a file's details, or records an upload. False when there is no such file. */
export const updateExtraFile = async (
  name: string,
  changes: Partial<Omit<ExtraFile, 'name'>>
): Promise<boolean> => {
  const file = await findExtraFile(name);
  if (!file) return false;
  await getStore().hset(FILES_KEY, { [name]: JSON.stringify({ ...file, ...changes, name }) });
  return true;
};

export const deleteExtraFile = async (name: string): Promise<boolean> =>
  (await getStore().hdel(FILES_KEY, name)) > 0;

/** Whether the site has reached the file's phase. An unknown phase on either side counts as no. */
export const isPhaseReached = (phase: string, activePhase: string): boolean => {
  const opensAt = MLTK_PHASES.findIndex((p) => p.id === phase);
  return opensAt >= 0 && MLTK_PHASES.findIndex((p) => p.id === activePhase) >= opensAt;
};

export const resetExtraFiles = (): void => {
  reset();
};
