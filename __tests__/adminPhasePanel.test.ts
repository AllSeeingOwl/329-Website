/**
 * @jest-environment jsdom
 */
/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';

// Cypress's chai typings shadow Jest's expect in this project; use Jest's explicitly.
const expect = (globalThis as any).expect as jest.Expect;

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'admin', 'index.html'), 'utf8');

const PHASES = ['phase1', 'phase2', 'phase_from_the_future'].map((id) => ({
  id,
  name: `Name of ${id}`,
  activeModules: [`${id}-open.html`],
  heldBackModules: [`${id}-held.html`],
}));

let calls: { url: string; options: RequestInit }[];
let activePhaseId: string;
let setFails: boolean;

const reply = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  headers: { get: () => 'application/json' },
  json: async () => data,
  text: async () => JSON.stringify(data),
});

const fakeFetch = async (url: string, options: RequestInit = {}) => {
  calls.push({ url, options });
  if (url === '/api/admin/live-phases') {
    return reply({ success: true, activePhaseId, phases: PHASES });
  }
  if (url === '/api/admin/csrf-token') return reply({ csrfToken: 'test-csrf-token' });
  if (url === '/api/admin/phases/set') {
    if (setFails) return reply({ error: 'Failed to set active phase' }, 500);
    activePhaseId = JSON.parse(options.body as string).phaseId;
    return reply({ success: true, activePhaseId });
  }
  return reply({
    success: true,
    config: [],
    emails: [],
    logs: [],
    announcements: [],
    guides: [],
    connected: true,
    files: [],
    phases: [],
    parcels: [],
    stats: {},
  });
};

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const cards = () => Array.from(document.querySelectorAll('#phases-list .phase-card'));
const activateButton = (phaseId: string) =>
  cards()
    .find((card) => card.textContent!.includes(`Name of ${phaseId}`))!
    .querySelector('button') as HTMLButtonElement;
const setCalls = () => calls.filter((c) => c.url === '/api/admin/phases/set');

describe('admin panel phase control', () => {
  let confirmSpy: jest.SpyInstance;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout'] }); // stops the session countdown interval
    calls = [];
    activePhaseId = 'phase1';
    setFails = false;
    (window as any).fetch = fakeFetch;
    confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);

    const page = new DOMParser().parseFromString(html, 'text/html');
    const script = Array.from(page.querySelectorAll('script'))
      .map((el) => el.textContent)
      .join('\n');
    page.querySelectorAll('script').forEach((el) => el.remove());
    document.body.innerHTML = page.body.innerHTML;
    new Function(script)();
    await flush();
  });

  afterEach(() => {
    confirmSpy.mockRestore();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('shows a card for every phase the site offers, with only the live one marked ACTIVE', () => {
    expect(cards()).toHaveLength(PHASES.length);
    const active = cards().filter((card) => card.querySelector('.badge-active'));
    expect(active).toHaveLength(1);
    expect(active[0].textContent).toContain('Name of phase1');
    expect(active[0].querySelector('button')).toBeNull();
  });

  it('activates a phase on the live endpoint, with the CSRF header, and refreshes', async () => {
    calls = [];
    activateButton('phase2').click();
    await flush();

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(setCalls()).toHaveLength(1);
    expect(setCalls()[0].options.method).toBe('POST');
    expect(JSON.parse(setCalls()[0].options.body as string)).toEqual({ phaseId: 'phase2' });
    expect((setCalls()[0].options.headers as any)['X-CSRF-Token']).toBe('test-csrf-token');

    const urls = calls.map((c) => c.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        '/api/admin/live-phases',
        '/api/admin/dashboard-config',
        '/api/admin/audit-logs',
      ])
    );
    const active = cards().filter((card) => card.querySelector('.badge-active'));
    expect(active).toHaveLength(1);
    expect(active[0].textContent).toContain('Name of phase2');
    expect(document.activeElement).toBe(active[0]);
  });

  it('reports a failed activation and leaves the live phase where it was', async () => {
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    setFails = true;
    const button = activateButton('phase2');
    button.click();
    await flush();

    expect(document.getElementById('global-status')!.textContent).toBe(
      'Failed to set active phase'
    );
    expect(button.isConnected).toBe(true);
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe('[ ACTIVATE PHASE ]');
    const active = cards().filter((card) => card.querySelector('.badge-active'));
    expect(active).toHaveLength(1);
    expect(active[0].textContent).toContain('Name of phase1');
  });

  it('sends nothing when the confirmation is cancelled', async () => {
    confirmSpy.mockReturnValue(false);
    calls = [];
    activateButton('phase2').click();
    await flush();

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(0);
  });
});
