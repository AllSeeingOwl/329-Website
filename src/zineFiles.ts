import { StoredFile, isMp3, isPdf, isZip } from './fileStorage';

/**
 * The finished zine downloads. This repository is public, so they are never committed: they live in
 * private storage (src/fileStorage.ts) and are uploaded from the admin panel.
 * Readers get them through this server, after the checks in src/phaseAccess.ts, and never see a
 * storage link that could be passed on.
 */

export interface ZineFile extends StoredFile {
  file: string;
  title: string;
  /** Checks the first bytes, so a file can't be uploaded into the wrong slot. */
  matches: (body: Buffer) => boolean;
  /** Also needs a solved scanner (src/radioUnlock.ts), not just the zine serial. */
  needsRelayClearance?: boolean;
}

export const ZINE_FILES: ReadonlyArray<ZineFile> = [
  {
    file: 'UNCUT_PUZZLE.pdf',
    key: 'zine/UNCUT_PUZZLE.pdf',
    title: 'Uncut Puzzle',
    contentType: 'application/pdf',
    matches: isPdf,
  },
  {
    file: 'VIRTUE_VILLAGE_LAYOUTS.pdf',
    key: 'zine/VIRTUE_VILLAGE_LAYOUTS.pdf',
    title: 'Virtue Village Layouts',
    contentType: 'application/pdf',
    matches: isPdf,
  },
  {
    file: 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    key: 'zine/SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip',
    title: 'Seedless Grapes Motel Blueprints',
    contentType: 'application/zip',
    matches: isZip,
  },
  {
    file: '104_9_PIRATE_INTERCEPT.mp3',
    key: 'zine/104_9_PIRATE_INTERCEPT.mp3',
    title: '104.9 Pirate Intercept',
    contentType: 'audio/mpeg',
    matches: isMp3,
  },
  {
    file: 'ROGUE_RELAY_INTERCEPT.mp3',
    key: 'zine/ROGUE_RELAY_INTERCEPT.mp3',
    title: 'Rogue Relay Intercept (from Phase 2)',
    contentType: 'audio/mpeg',
    matches: isMp3,
    needsRelayClearance: true,
  },
];

export const findZineFile = (file: string): ZineFile | undefined =>
  ZINE_FILES.find((f) => f.file === file);
