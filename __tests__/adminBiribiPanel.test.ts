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

const BASE = '/api/admin/biribi-parcels';

const parcel = (hub: number, door: string, extra: object = {}) => ({
  id: `${hub}-${door}`,
  hub,
  door,
  sender: 'Fake Sender',
  title: `Fake ${hub}-${door}`,
  text: 'Fake line one.\nFake line two.',
  active: true,
  opens: 0,
  ...extra,
});

let calls: { url: string; options: RequestInit }[];
let stored: ReturnType<typeof parcel>[];
let conflict: boolean;

const reply = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  headers: { get: () => 'application/json' },
  json: async () => data,
  text: async () => JSON.stringify(data),
});

const fakeFetch = async (url: string, options: RequestInit = {}) => {
  calls.push({ url, options });
  const method = options.method || 'GET';
  if (url === '/api/admin/csrf-token') return reply({ csrfToken: 'test-csrf-token' });
  if (url.startsWith(BASE)) {
    if (method === 'GET') return reply({ success: true, parcels: stored });
    if (conflict) return reply({ success: false, message: 'That address already has one.' }, 409);
    const id = url.slice(BASE.length + 1);
    if (method === 'DELETE') {
      stored = stored.filter((p) => p.id !== id);
      return reply({ success: true });
    }
    const body = JSON.parse(options.body as string);
    const saved = parcel(Number(body.hub), body.door, body);
    saved.hub = Number(body.hub);
    stored = [...stored.filter((p) => p.id !== id), { ...saved, id: `${saved.hub}-${saved.door}` }];
    return reply(
      { success: true, id: `${saved.hub}-${saved.door}` },
      method === 'POST' ? 201 : 200
    );
  }
  return reply({
    success: true,
    phases: [],
    config: [],
    emails: [],
    logs: [],
    announcements: [],
    guides: [],
    stats: {},
  });
};

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const el = <T extends HTMLElement = HTMLInputElement>(id: string) =>
  document.getElementById(id) as T;
const rows = () => Array.from(document.querySelectorAll('#biribi-table-body tr'));
const rowButton = (label: string) =>
  document.querySelector(`#biribi-table-body button[aria-label="${label}"]`) as HTMLButtonElement;
const writes = () =>
  calls.filter((c) => c.url.startsWith(BASE) && (c.options.method || 'GET') !== 'GET');

const fill = (values: Record<string, string>) => {
  for (const [field, value] of Object.entries(values)) el(`biribi-${field}`).value = value;
};
const save = async () => {
  el<HTMLButtonElement>('biribi-save-btn').click();
  await flush();
};
const typed = {
  hub: '12',
  door: '0',
  sender: 'Fake Courier',
  title: 'Fake Crate',
  text: 'Fake first.\nFake second.',
};

describe('admin panel Biribi parcels', () => {
  let confirmSpy: jest.SpyInstance;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout'] }); // stops the session countdown interval
    calls = [];
    stored = [parcel(3, '00', { title: '<img src=x>', opens: 4 }), parcel(5, '0')];
    conflict = false;
    (window as any).fetch = fakeFetch;
    confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);

    const page = new DOMParser().parseFromString(html, 'text/html');
    const script = Array.from(page.querySelectorAll('script'))
      .map((node) => node.textContent)
      .join('\n');
    page.querySelectorAll('script').forEach((node) => node.remove());
    document.body.innerHTML = page.body.innerHTML;
    new Function(script)();
    await flush();
  });

  afterEach(() => {
    confirmSpy.mockRestore();
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('lists parcels as plain text', () => {
    expect(rows()).toHaveLength(2);
    const cells = Array.from(rows()[0].querySelectorAll('td')).map((td) => td.textContent);
    expect(cells.slice(0, 6)).toEqual(['3', '00', 'Fake Sender', '<img src=x>', 'ON', '4']);
    expect(document.querySelector('#biribi-table-body img')).toBeNull();
    expect(rowButton('Delete parcel at hub 3, door 00')).not.toBeNull();
  });

  it('offers every door, with 0 and 00 separate', () => {
    const doors = Array.from(el<HTMLSelectElement>('biribi-door').options).map((o) => o.value);
    expect(doors).toEqual(['', '0', '00', ...Array.from({ length: 36 }, (_, i) => String(i + 1))]);
  });

  it('labels every control', () => {
    for (const control of document.querySelectorAll<HTMLInputElement>(
      '#biribi-form input:not([type="hidden"]), #biribi-form select, #biribi-form textarea'
    )) {
      expect(control.labels).toHaveLength(1);
    }
  });

  it('adds a parcel, keeping line breaks, then clears the form and focuses the new row', async () => {
    fill(typed);
    await save();

    expect(writes()).toHaveLength(1);
    expect(writes()[0].url).toBe(BASE);
    expect(writes()[0].options.method).toBe('POST');
    expect((writes()[0].options.headers as any)['X-CSRF-Token']).toBe('test-csrf-token');
    expect(JSON.parse(writes()[0].options.body as string)).toEqual({ ...typed, active: false });
    expect(rows()).toHaveLength(3);
    expect(el('biribi-title').value).toBe('');
    expect(el('biribi-status').textContent).toContain('HIDDEN FROM PLAYERS');
    expect(document.activeElement).toBe(rowButton('Edit parcel at hub 12, door 0'));
  });

  it('edits a parcel through the same form', async () => {
    rowButton('Edit parcel at hub 3, door 00').click();
    expect(el('biribi-hub').value).toBe('3');
    expect(el('biribi-door').value).toBe('00');
    expect(el('biribi-text').value).toBe('Fake line one.\nFake line two.');
    expect(el('biribi-active').checked).toBe(true);
    expect(el('biribi-form-heading').textContent).toContain('hub 3, door 00');
    expect(document.activeElement).toBe(el('biribi-hub'));

    fill({ hub: '4' });
    await save();

    expect(writes()[0].url).toBe(`${BASE}/3-00`);
    expect(writes()[0].options.method).toBe('PUT');
    expect(el('biribi-id').value).toBe('');
    expect(el('biribi-form-heading').textContent).toBe('ADD A PARCEL');
    expect(document.activeElement).toBe(rowButton('Edit parcel at hub 4, door 00'));
  });

  it('cancels an edit', () => {
    rowButton('Edit parcel at hub 5, door 0').click();
    el<HTMLButtonElement>('biribi-cancel-btn').click();
    expect(el('biribi-id').value).toBe('');
    expect(el('biribi-title').value).toBe('');
  });

  it('keeps what was typed when the address is taken', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    conflict = true;
    fill(typed);
    el('biribi-active').checked = true;
    await save();

    expect(el('biribi-status').textContent).toBe('That address already has one.');
    for (const [field, value] of Object.entries(typed)) {
      expect(el(`biribi-${field}`).value).toBe(value);
    }
    expect(el('biribi-active').checked).toBe(true);
    expect(el<HTMLButtonElement>('biribi-save-btn').disabled).toBe(false);
  });

  it('sends nothing when a delete is cancelled', async () => {
    confirmSpy.mockReturnValue(false);
    rowButton('Delete parcel at hub 5, door 0').click();
    await flush();

    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('hub 5, door 0'));
    expect(writes()).toHaveLength(0);
    expect(rows()).toHaveLength(2);
  });

  it('deletes after confirmation and moves focus to a remaining row', async () => {
    rowButton('Delete parcel at hub 3, door 00').click();
    await flush();

    expect(writes()[0].url).toBe(`${BASE}/3-00`);
    expect(writes()[0].options.method).toBe('DELETE');
    expect(rows()).toHaveLength(1);
    expect(document.activeElement).toBe(rowButton('Edit parcel at hub 5, door 0'));
  });
});
