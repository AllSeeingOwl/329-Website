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
let failure: { status: number; message: string } | null;
let listFails: boolean;
let held: Promise<void> | null; // while set, writes wait for it before they are answered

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
    if (method === 'GET') {
      if (listFails) return reply({ success: false, message: 'List is down.' }, 503);
      return reply({ success: true, parcels: stored });
    }
    if (held) await held;
    if (failure) return reply({ success: false, message: failure.message }, failure.status);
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
    connected: true,
    files: [],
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
// Types as a person would, so the form hears about it.
const type = (field: string, value: string) => {
  const input = el(`biribi-${field}`);
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
// Holds back the answer to the next save; call the result to let it through.
const holdSave = () => {
  let release = () => {};
  held = new Promise((resolve) => (release = resolve));
  return async () => {
    release();
    await flush();
  };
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
    failure = null;
    listFails = false;
    held = null;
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
    failure = { status: 409, message: 'That address already has one.' };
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

  describe('while a save is pending', () => {
    it('leaves another parcel opened for editing alone', async () => {
      const finish = holdSave();
      fill(typed);
      await save();
      rowButton('Edit parcel at hub 5, door 0').click();
      type('title', 'Fake retitle');
      await finish();

      expect(rows()).toHaveLength(3);
      expect(el('biribi-id').value).toBe('5-0');
      expect(el('biribi-title').value).toBe('Fake retitle');
      expect(el('biribi-form-heading').textContent).toContain('hub 5, door 0');
      expect(document.activeElement).toBe(el('biribi-title'));
      expect(el('biribi-status').textContent).toContain('hub 12, door 0 SAVED');
    });

    it('keeps new typing after an add, and says it is not saved', async () => {
      const finish = holdSave();
      fill(typed);
      await save();
      type('title', 'Fake next title');
      await finish();

      expect(el('biribi-id').value).toBe('');
      expect(el('biribi-title').value).toBe('Fake next title');
      expect(document.activeElement).toBe(el('biribi-title'));
      expect(el('biribi-status').textContent).toContain('NOT SAVED YET');
    });

    it('keeps new typing after a move, still editing the parcel at its new address', async () => {
      const finish = holdSave();
      rowButton('Edit parcel at hub 3, door 00').click();
      fill({ hub: '4' });
      await save();
      type('text', 'Fake afterthought');
      await finish();

      expect(el('biribi-id').value).toBe('4-00');
      expect(el('biribi-form-heading').textContent).toContain('hub 4, door 00');
      expect(el('biribi-text').value).toBe('Fake afterthought');
      expect(document.activeElement).toBe(el('biribi-text'));
    });

    it('names the parcel that failed when the form has moved on', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      failure = { status: 404, message: 'Fake missing.' };
      const finish = holdSave();
      rowButton('Edit parcel at hub 3, door 00').click();
      await save();
      rowButton('Edit parcel at hub 5, door 0').click();
      await finish();

      expect(el('biribi-id').value).toBe('5-0');
      expect(document.activeElement).toBe(el('biribi-hub'));
      expect(el('biribi-status').textContent).toBe('hub 3, door 00 WAS NOT SAVED. Fake missing.');
    });
  });

  it('offers to add the text again when the edited parcel has gone', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    rowButton('Edit parcel at hub 3, door 00').click();
    type('text', 'Fake long rewrite');
    failure = { status: 404, message: 'Fake missing.' };
    stored = [parcel(5, '0')];
    await save();

    expect(el('biribi-form-heading').textContent).toBe('ADD A PARCEL');
    expect(el('biribi-text').value).toBe('Fake long rewrite');
    expect(el('biribi-status').textContent).toContain('PRESS SAVE TO ADD IT');
    expect(rows()).toHaveLength(1);

    failure = null;
    await save();
    expect(writes()[1].options.method).toBe('POST');
    expect(JSON.parse(writes()[1].options.body as string).text).toBe('Fake long rewrite');
  });

  it('refreshes the list after a failed save, keeping the reason on screen', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    failure = { status: 503, message: 'Fake outage.' };
    fill(typed);
    stored = [...stored, parcel(12, '0')];
    await save();
    expect(rows()).toHaveLength(3);
    expect(el('biribi-status').textContent).toBe('Fake outage.');

    listFails = true;
    await save();
    expect(el('biribi-status').textContent).toBe('Fake outage.');
  });

  describe('text length', () => {
    const count = () => el('biribi-text-count').textContent;

    it('is counted as you type, edit and clear', () => {
      expect(count()).toBe('0 OF 5000 CHARACTERS');
      type('text', '  Fake  ');
      expect(count()).toBe('4 OF 5000 CHARACTERS');
      rowButton('Edit parcel at hub 5, door 0').click();
      expect(count()).toBe('29 OF 5000 CHARACTERS');
      el<HTMLButtonElement>('biribi-cancel-btn').click();
      expect(count()).toBe('0 OF 5000 CHARACTERS');
    });

    it('over the limit keeps every character and blocks saving', async () => {
      const long = 'x'.repeat(5012);
      expect(el('biribi-text').hasAttribute('maxlength')).toBe(false);
      fill(typed);
      type('text', long);
      expect(count()).toBe('5012 OF 5000 CHARACTERS');
      expect(el('biribi-text-warning').textContent).not.toBe('');
      expect(el('biribi-text').getAttribute('aria-invalid')).toBe('true');
      await save();

      expect(writes()).toHaveLength(0);
      expect(el('biribi-status').textContent).toContain('12 CHARACTERS TOO LONG');
      expect(el('biribi-text').value).toBe(long);
      expect(document.activeElement).toBe(el('biribi-text'));

      type('text', long.slice(12));
      expect(el('biribi-text-warning').textContent).toBe('');
      expect(el('biribi-text').hasAttribute('aria-invalid')).toBe(false);
      await save();
      expect(writes()).toHaveLength(1);
    });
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
