import path from 'path';

/**
 * Decodes a request path and resolves it the way express.static does ("/./a", "//a" and "/x/../a"
 * all become "/a"). Every check that locks a page by its path must compare this value, never the
 * raw path, or another spelling of the same path gets past the lock.
 * Throws URIError when the path is malformed.
 */
export const resolveRequestPath = (reqPath: string): string =>
  path.posix.normalize('/' + decodeURIComponent(reqPath).replace(/\\/g, '/'));
