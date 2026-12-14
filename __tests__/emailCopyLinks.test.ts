/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import app from '../server';
import { setActivePhase } from '../db';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

/**
 * Every 3minsto9.co.uk link in the email copy (docs/emails) must resolve on the site while the
 * phase those emails belong to (Phase 2) is active. Zine-gated downloads may redirect to
 * /system-override for readers without the zine cookie; anything else must load directly.
 */

const EMAIL_DIR = path.join(__dirname, '..', 'docs', 'emails');
const ZINE_GATED = new Set(['/SEEDLESS_GRAPES_MOTEL_BLUEPRINTS.zip']);

const collectPaths = (): string[] => {
  const paths = new Set<string>();
  for (const file of fs.readdirSync(EMAIL_DIR)) {
    if (!file.endsWith('.md')) continue;
    const text = fs.readFileSync(path.join(EMAIL_DIR, file), 'utf8');
    const re = /3minsto9\.co\.uk(\/[A-Za-z0-9._~\-/]*)?(\?[^\s`)"'>]*)?/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      if (match[2]) paths.add('QUERY:' + match[0]);
      paths.add(match[1] && match[1] !== '/' ? match[1].replace(/[.)]+$/, '') : '/');
    }
  }
  return [...paths].sort();
};

describe('email copy links', () => {
  const paths = collectPaths();

  beforeAll(async () => {
    await setActivePhase('phase2');
  });
  afterAll(async () => {
    await setActivePhase('phase1');
  });

  it('finds links to check', () => {
    expect(paths.length).toBeGreaterThan(5);
  });

  it('uses no query strings (the site ignores them)', () => {
    expect(paths.filter((p) => p.startsWith('QUERY:'))).toEqual([]);
  });

  for (const linkPath of paths.filter((p) => !p.startsWith('QUERY:'))) {
    it(`${linkPath} resolves`, async () => {
      const res = await request(app).get(linkPath);
      if (ZINE_GATED.has(linkPath)) {
        expect(res.status).toBe(302);
        expect(res.headers.location).toBe('/system-override');
      } else {
        expect(res.status).toBe(200);
      }
    });
  }
});
