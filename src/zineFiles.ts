import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { Request, Response } from 'express';
import { BlobError, Bucket } from '@upstash/blob';

/**
 * The finished zine downloads. This repository is public, so they are never committed: they live in
 * a private Upstash Blob bucket (UPSTASH_BLOB_TOKEN) and are uploaded from the admin panel.
 * Readers get them through this server, after the checks in src/phaseAccess.ts, and never see a
 * storage link that could be passed on.
 */

export interface ZineFile {
  file: string;
  title: string;
  contentType: string;
  /** Checks the first bytes, so a file can't be uploaded into the wrong slot. */
  matches: (body: Buffer) => boolean;
}

export const ZINE_FILE_MAX_BYTES = 50 * 1024 * 1024;

const LINK_LIFETIME = '2m';

const isPdf = (body: Buffer): boolean => body.subarray(0, 5).toString('latin1') === '%PDF-';
const isZip = (body: Buffer): boolean => body.subarray(0, 4).toString('latin1') === 'PK\x03\x04';
const isMp3 = (body: Buffer): boolean =>
  body.subarray(0, 3).toString('latin1') === 'ID3' ||
  (body.length > 1 && body[0] === 0xff && (body[1] & 0xe0) === 0xe0);

export const ZINE_FILES: ReadonlyArray<ZineFile> = [
  {
    file: 'UNCUT_PUZZLE.pdf',
    title: 'Uncut Puzzle',
    contentType: 'application/pdf',
    matches: isPdf,
  },
  {
    file: 'VIRTUE_VILLAGE_LAYOUTS.pdf',
    title: 'Virtue Village Layouts',
    contentType: 'application/pdf',
    matches: isPdf,
  },
  {
    file: 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    title: 'Seedless Grapes Motel Blueprints',
    contentType: 'application/zip',
    matches: isZip,
  },
  {
    file: '104_9_PIRATE_INTERCEPT.mp3',
    title: '104.9 Pirate Intercept',
    contentType: 'audio/mpeg',
    matches: isMp3,
  },
];

export const findZineFile = (file: string): ZineFile | undefined =>
  ZINE_FILES.find((f) => f.file === file);

const storageToken = (): string => (process.env.UPSTASH_BLOB_TOKEN || '').trim();

export const isZineStorageConnected = (): boolean => Boolean(storageToken());

let bucket: Bucket | null = null;
const getBucket = (): Bucket => {
  if (!bucket) bucket = new Bucket({ token: storageToken() });
  return bucket;
};

const keyFor = (file: ZineFile): string => `zine/${file.file}`;

/** The stored file's size and upload time, or null if it hasn't been uploaded. */
export const getZineFileInfo = async (
  file: ZineFile
): Promise<{ bytes: number; uploadedAt: string } | null> => {
  try {
    const { size, uploadedAt } = await getBucket().info(keyFor(file));
    return { bytes: size, uploadedAt: uploadedAt.toISOString() };
  } catch (error) {
    if (BlobError.is(error) && error.code === 'not_found') return null;
    throw error;
  }
};

export const saveZineFile = async (file: ZineFile, body: Buffer): Promise<void> => {
  await getBucket().put(keyFor(file), new Uint8Array(body), {
    contentType: file.contentType,
    cache: 'no-store',
  });
};

export const deleteZineFile = async (file: ZineFile): Promise<void> => {
  await getBucket().del(keyFor(file));
};

const PASSED_HEADERS = ['content-length', 'content-range', 'etag', 'last-modified'];

/**
 * Sends a stored file to a reader who has already been allowed it. Returns false, with nothing
 * sent, when there is no file to send (not uploaded, or storage is unavailable).
 */
export const sendZineFile = async (
  file: ZineFile,
  req: Request,
  res: Response
): Promise<boolean> => {
  if (!isZineStorageConnected()) return false;
  const headers = {
    'Content-Type': file.contentType,
    'Cache-Control': 'private, no-store',
    'Accept-Ranges': 'bytes',
  };

  try {
    if (req.method === 'HEAD') {
      const info = await getZineFileInfo(file);
      if (!info) return false;
      res.set({ ...headers, 'Content-Length': String(info.bytes) }).end();
      return true;
    }

    const { url } = await getBucket().signedReadUrl(keyFor(file), { expiresIn: LINK_LIFETIME });
    const aborter = new AbortController();
    res.once('close', () => aborter.abort());
    const stored = await fetch(url, {
      // identity: a compressed answer would not match the length passed on below.
      headers: {
        'Accept-Encoding': 'identity',
        ...(req.headers.range ? { Range: req.headers.range } : {}),
      },
      signal: aborter.signal,
    });
    if (stored.status === 416) {
      res.status(416).set('Content-Range', stored.headers.get('content-range') || 'bytes */*');
      res.end();
      return true;
    }
    if (!stored.ok || !stored.body) {
      if (stored.status !== 404) console.error('Zine storage answered', stored.status);
      return false;
    }

    res.status(stored.status).set(headers);
    for (const name of PASSED_HEADERS) {
      const value = stored.headers.get(name);
      if (value) res.set(name, value);
    }
    await pipeline(Readable.fromWeb(stored.body as Parameters<typeof Readable.fromWeb>[0]), res);
    return true;
  } catch (error) {
    // The reader left, or storage stopped part-way: the response has begun, so it can only end.
    if (res.headersSent || res.destroyed) return true;
    console.error('Could not read a zine file:', error instanceof Error ? error.message : error);
    return false;
  }
};
