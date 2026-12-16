import fs from 'fs';
import path from 'path';

/**
 * Studio-built reference guides for the three zine downloads.
 *
 * They are watermarked stand-ins, built by `pnpm run build:downloads` from the Drive design briefs,
 * for checking commissioned art against. They live outside public/ so express.static can never
 * serve them, and only logged-in admins can download them (GET /api/admin/reference-guides/:file).
 * They must never be shown to artists, who are briefed blind.
 */

export interface ReferenceGuide {
  file: string;
  title: string;
}

export const REFERENCE_GUIDES: ReadonlyArray<ReferenceGuide> = [
  { file: 'UNCUT_PUZZLE.pdf', title: 'Uncut Puzzle (4-page PDF)' },
  { file: 'VIRTUE_VILLAGE_LAYOUTS.pdf', title: 'Virtue Village Layouts (32-page PDF)' },
  { file: 'SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip', title: 'Seedless Grapes Motel Blueprints (ZIP)' },
];

/** Works from the repo root (ts-node), from dist/ (compiled) and in the Docker image. */
export const resolveReferenceGuidesDir = (): string => {
  const candidates = [
    path.join(__dirname, '..', 'private', 'reference-guides'),
    path.join(__dirname, '..', '..', 'private', 'reference-guides'),
  ];
  return candidates.find((dir) => fs.existsSync(dir)) || candidates[0];
};

export const findReferenceGuide = (file: string): ReferenceGuide | undefined =>
  REFERENCE_GUIDES.find((g) => g.file === file);

/** Name the file is saved under, so it is never mistaken for the finished download. */
export const referenceDownloadName = (file: string): string => `REFERENCE_GUIDE_${file}`;
