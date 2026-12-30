import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { Request, Response } from 'express';
import { BlobError, Bucket } from '@upstash/blob';

/**
 * Private file storage: an Upstash Blob bucket (UPSTASH_BLOB_TOKEN). Files are streamed through
 * this server, so readers never see a storage link. Callers check who may have a file first.
 */

export interface StoredFile {
  key: string;
  contentType: string;
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

const LINK_LIFETIME = '2m';

const textAt = (body: Buffer, start: number, end: number): string =>
  body.subarray(start, end).toString('latin1');

// Checks on a file's first bytes, so its real type can't differ from its name.
export const isPdf = (body: Buffer): boolean => textAt(body, 0, 5) === '%PDF-';
export const isZip = (body: Buffer): boolean => textAt(body, 0, 4) === 'PK\x03\x04';
export const isMp3 = (body: Buffer): boolean =>
  textAt(body, 0, 3) === 'ID3' ||
  (body.length > 1 && body[0] === 0xff && (body[1] & 0xe0) === 0xe0);
export const isPng = (body: Buffer): boolean => textAt(body, 0, 4) === '\x89PNG';
export const isJpg = (body: Buffer): boolean => textAt(body, 0, 3) === '\xff\xd8\xff';
export const isWebp = (body: Buffer): boolean =>
  textAt(body, 0, 4) === 'RIFF' && textAt(body, 8, 12) === 'WEBP';
export const isWav = (body: Buffer): boolean =>
  textAt(body, 0, 4) === 'RIFF' && textAt(body, 8, 12) === 'WAVE';
export const isMp4 = (body: Buffer): boolean => textAt(body, 4, 8) === 'ftyp';

const storageToken = (): string => (process.env.UPSTASH_BLOB_TOKEN || '').trim();

export const isStorageConnected = (): boolean => Boolean(storageToken());

let bucket: Bucket | null = null;
const getBucket = (): Bucket => {
  if (!bucket) bucket = new Bucket({ token: storageToken() });
  return bucket;
};

/** The stored file's size and upload time, or null if it hasn't been uploaded. */
export const getStoredFileInfo = async (
  file: StoredFile
): Promise<{ bytes: number; uploadedAt: string } | null> => {
  try {
    const { size, uploadedAt } = await getBucket().info(file.key);
    return { bytes: size, uploadedAt: uploadedAt.toISOString() };
  } catch (error) {
    if (BlobError.is(error) && error.code === 'not_found') return null;
    throw error;
  }
};

export const saveStoredFile = async (file: StoredFile, body: Buffer): Promise<void> => {
  await getBucket().put(file.key, new Uint8Array(body), {
    contentType: file.contentType,
    cache: 'no-store',
  });
};

export const deleteStoredFile = async (file: StoredFile): Promise<void> => {
  await getBucket().del(file.key);
};

const PASSED_HEADERS = ['content-length', 'content-range', 'etag', 'last-modified'];

/**
 * Sends a stored file to a reader who has already been allowed it. Returns false, with nothing
 * sent, when there is no file to send (not uploaded, or storage is unavailable).
 */
export const sendStoredFile = async (
  file: StoredFile,
  req: Request,
  res: Response
): Promise<boolean> => {
  if (!isStorageConnected()) return false;
  const headers = {
    'Content-Type': file.contentType,
    'Cache-Control': 'private, no-store',
    'Accept-Ranges': 'bytes',
  };

  try {
    if (req.method === 'HEAD') {
      const info = await getStoredFileInfo(file);
      if (!info) return false;
      res.set({ ...headers, 'Content-Length': String(info.bytes) }).end();
      return true;
    }

    const { url } = await getBucket().signedReadUrl(file.key, { expiresIn: LINK_LIFETIME });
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
      if (stored.status !== 404) console.error('File storage answered', stored.status);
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
    console.error('Could not read a stored file:', error instanceof Error ? error.message : error);
    return false;
  }
};
