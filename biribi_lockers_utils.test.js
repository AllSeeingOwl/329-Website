/**
 * @jest-environment jsdom
 */

const fs = require('fs');
const path = require('path');
const { regionForHub, setupBiribiLockers, THUNK_MS } = require('./public/biribi_lockers_utils');
const { regionForHub: serverRegionForHub } = require('./src/biribiMisdeliveries');

const pageHtml = fs.readFileSync(path.join(__dirname, 'public', 'biribi-lockers.html'), 'utf8');

const SPIN_MS = 1000;
const TIMEOUT_MS = 10000;

const MESSAGES = {
  closed: 'THIS HUB HAS NOT BEEN COMMISSIONED. PLEASE DO NOT QUEUE.',
  jammed: 'LEVER JAMMED. THE CROUPIER ASKS THAT YOU STEP BACK FOR A WHILE.',
  network_down: 'NETWORK DOWN. YOUR PARCEL IS PROBABLY FINE. TRY AGAIN SHORTLY.',
  invalid: 'NO SUCH ADDRESS. HUBS RUN FROM 1 TO 380.',
};

const FAKE_PARCEL = {
  status: 'parcel',
  region: 'everywhere',
  sender: 'Test Sender',
  title: 'Test Title',
  text: '<b>hi</b>\nthere',
};
const FAKE_MISDELIVERY = {
  status: 'misdelivery',
  region: 'everywhere',
  text: 'A fake test object.',
};

describe('regionForHub', () => {
  test('agrees with the server for every hub', () => {
    for (let hub = 1; hub <= 380; hub++) {
      expect(regionForHub(hub)).toBe(serverRegionForHub(hub));
    }
  });

  test('has no region for a hub that does not exist', () => {
    for (const hub of [0, -1, 381, 1.5, NaN, null, undefined]) {
      expect(regionForHub(hub)).toBeNull();
    }
  });
});

describe('setupBiribiLockers', () => {
  let reducedMotion;

  const el = (id) => document.getElementById(id);
  const doors = () => Array.from(document.querySelectorAll('.door'));
  const door = (id) => document.querySelector(`.door[data-door="${id}"]`);
  const litDoors = () => doors().filter((d) => d.classList.contains('is-lit'));
  const lever = () => el('lever');
  const result = () => el('locker-result');

  const typeHub = (value) => {
    el('hub-input').value = value;
    el('hub-input').dispatchEvent(new Event('input', { bubbles: true }));
  };
  const chooseAddress = (hub, doorId) => {
    typeHub(hub);
    door(doorId).click();
  };
  const respondWith = (body, httpStatus = 200) => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      status: httpStatus,
      ok: httpStatus < 400,
      json: async () => body,
    });
  };
  // A request the test answers by hand.
  const holdResponse = () => {
    let answer;
    globalThis.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          answer = (body) => resolve({ status: 200, ok: true, json: async () => body });
        })
    );
    return (body) => answer(body);
  };
  const advance = (ms) => jest.advanceTimersByTimeAsync(ms);
  const stopLights = () => advance(SPIN_MS + 100);
  // The lights, then the pause on the chosen door.
  const finishSpin = () => advance(SPIN_MS + THUNK_MS + 100);

  beforeEach(() => {
    jest.useFakeTimers();
    reducedMotion = false;
    window.matchMedia = jest.fn(() => ({ matches: reducedMotion }));
    // jsdom has no layout, so it does not provide this.
    Element.prototype.scrollIntoView = jest.fn();
    document.documentElement.innerHTML = pageHtml;
    respondWith(FAKE_MISDELIVERY);
    setupBiribiLockers({ spinMs: SPIN_MS });
  });

  afterEach(() => {
    jest.useRealTimers();
    delete globalThis.fetch;
    delete window.matchMedia;
    delete Element.prototype.scrollIntoView;
  });

  test('does nothing when the locker bank is missing', () => {
    document.body.innerHTML = '';
    expect(() => setupBiribiLockers()).not.toThrow();
  });

  describe('doors', () => {
    test('are 38 unpressed buttons, in order', () => {
      expect(doors().map((d) => d.dataset.door)).toEqual([
        '00',
        '0',
        ...Array.from({ length: 36 }, (_, i) => String(i + 1)),
      ]);
      for (const d of doors()) {
        expect(d.tagName).toBe('BUTTON');
        expect(d.type).toBe('button');
        expect(d.getAttribute('aria-pressed')).toBe('false');
      }
    });

    test.each([
      ['00', 'Door 00, green, vault'],
      ['0', 'Door 0, green, tower'],
      ['1', 'Door 1, red, small'],
      ['12', 'Door 12, black, small'],
      ['13', 'Door 13, red, medium'],
      ['24', 'Door 24, black, medium'],
      ['25', 'Door 25, red, large'],
      ['36', 'Door 36, black, large'],
    ])('door %s is labelled "%s"', (id, label) => {
      expect(door(id).getAttribute('aria-label')).toBe(label);
    });

    test('alternate red and black', () => {
      for (let n = 1; n <= 36; n++) {
        expect(door(String(n)).dataset.colour).toBe(n % 2 ? 'red' : 'black');
      }
    });

    test('only the latest choice is pressed, and 0 is not 00', () => {
      door('0').click();
      expect(door('0').getAttribute('aria-pressed')).toBe('true');
      expect(door('00').getAttribute('aria-pressed')).toBe('false');
      door('00').click();
      expect(door('0').getAttribute('aria-pressed')).toBe('false');
      expect(door('00').getAttribute('aria-pressed')).toBe('true');
      expect(el('door-readout').textContent).toBe('00');
    });
  });

  describe('lever', () => {
    test('is disabled until the hub is valid and a door is chosen', () => {
      expect(lever().disabled).toBe(true);
      typeHub('7');
      expect(lever().disabled).toBe(true);
      door('14').click();
      expect(lever().disabled).toBe(false);
      for (const hub of ['', '0', '381', '-1', '1.5', '1e2', 'abc']) {
        typeHub(hub);
        expect(lever().disabled).toBe(true);
      }
      for (const hub of ['1', '380', '007', ' 7 ']) {
        typeHub(hub);
        expect(lever().disabled).toBe(false);
      }
    });

    test('says so when the hub does not exist', () => {
      typeHub('381');
      expect(el('console-status').textContent).toBe(MESSAGES.invalid);
      expect(el('hub-input').getAttribute('aria-invalid')).toBe('true');
      expect(el('region-readout').textContent).toBe('HUB NOT RECOGNISED');
      typeHub('38');
      expect(el('console-status').textContent).not.toBe(MESSAGES.invalid);
      expect(el('hub-input').hasAttribute('aria-invalid')).toBe(false);
    });

    test('sends the address', async () => {
      chooseAddress(' 007 ', '00');
      lever().click();
      expect(fetch).toHaveBeenCalledWith(
        '/api/biribi/pull',
        expect.objectContaining({ method: 'POST', body: JSON.stringify({ hub: 7, door: '00' }) })
      );
      await finishSpin();
    });

    test('sends one request for two fast pulls, then can be pulled again', async () => {
      chooseAddress('7', '14');
      lever().click();
      lever().click();
      await advance(SPIN_MS / 2);
      lever().click();
      await finishSpin();
      expect(fetch).toHaveBeenCalledTimes(1);

      lever().click();
      await finishSpin();
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    test('keeps the address fixed while the lights run', async () => {
      chooseAddress('7', '14');
      lever().click();
      door('20').click();
      expect(el('hub-input').readOnly).toBe(true);
      expect(door('14').getAttribute('aria-pressed')).toBe('true');
      await finishSpin();
      expect(el('hub-input').readOnly).toBe(false);
      door('20').click();
      expect(door('20').getAttribute('aria-pressed')).toBe('true');
    });
  });

  describe('lights', () => {
    test.each(['00', '0', '1', '36'])('stop on the chosen door (%s)', async (id) => {
      chooseAddress('7', id);
      lever().click();
      const seen = new Set();
      for (let elapsed = 0; elapsed < SPIN_MS; elapsed += 50) {
        await advance(50);
        expect(litDoors().length).toBeLessThanOrEqual(1);
        litDoors().forEach((d) => seen.add(d.dataset.door));
      }
      expect(seen.size).toBeGreaterThan(5);
      await finishSpin();
      expect(litDoors()).toEqual([door(id)]);
    });

    test('hold back a result that arrives early', async () => {
      respondWith(FAKE_PARCEL);
      chooseAddress('7', '14');
      lever().click();
      await advance(SPIN_MS / 2);
      expect(result().hidden).toBe(true);
      expect(document.body.textContent).not.toContain(FAKE_PARCEL.title);
      expect(document.querySelector('.is-open')).toBeNull();
      await finishSpin();
      expect(result().hidden).toBe(false);
    });

    test('look the same for a parcel and a misdelivery until the result', async () => {
      const midSpin = async (body) => {
        document.documentElement.innerHTML = pageHtml;
        respondWith(body);
        setupBiribiLockers({ spinMs: SPIN_MS });
        chooseAddress('7', '14');
        lever().click();
        // Nine tenths through, the lights rest on the last door before the chosen one.
        await advance(SPIN_MS * 0.9);
        const snapshot = document.body.innerHTML;
        await finishSpin();
        return snapshot;
      };
      expect(await midSpin(FAKE_PARCEL)).toBe(await midSpin(FAKE_MISDELIVERY));
    });

    test('wait for a slow answer before showing a result', async () => {
      const answer = holdResponse();
      chooseAddress('7', '14');
      lever().click();
      await finishSpin();
      expect(litDoors()).toEqual([door('14')]);
      expect(result().hidden).toBe(true);
      answer(FAKE_MISDELIVERY);
      await advance(THUNK_MS);
      expect(result().hidden).toBe(false);
    });

    test('bring the doors into view as they start', async () => {
      chooseAddress('7', '14');
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      lever().click();
      expect(Element.prototype.scrollIntoView.mock.contexts).toEqual([el('locker-bank')]);
      await finishSpin();
    });

    test('are skipped for reduced motion', async () => {
      reducedMotion = true;
      chooseAddress('7', '14');
      lever().click();
      expect(litDoors()).toEqual([door('14')]);
      await advance(0);
      expect(result().hidden).toBe(false);
      expect(document.activeElement).toBe(result());
      // Nothing scrolls except to show the result.
      expect(Element.prototype.scrollIntoView.mock.contexts).toEqual([result()]);
    });
  });

  describe('pause on the chosen door', () => {
    test('shows the open door before the result takes focus', async () => {
      respondWith(FAKE_PARCEL);
      chooseAddress('7', '14');
      lever().focus();
      lever().click();
      await stopLights();
      expect(door('14').classList.contains('is-open')).toBe(true);
      expect(result().hidden).toBe(true);
      expect(document.activeElement).toBe(lever());
      await advance(THUNK_MS);
      expect(door('14').classList.contains('is-open')).toBe(true);
      expect(result().hidden).toBe(false);
      expect(document.activeElement).toBe(result());
    });

    test('outlasts the THUNK by long enough to see the open door', () => {
      const [, seconds] = pageHtml.match(/animation: burst ([\d.]+)s/);
      expect(THUNK_MS - Number(seconds) * 1000).toBeGreaterThanOrEqual(400);
    });

    test('ignores a second pull', async () => {
      chooseAddress('7', '14');
      lever().click();
      await stopLights();
      expect(lever().getAttribute('aria-disabled')).toBe('true');
      lever().click();
      await advance(THUNK_MS);
      expect(result().hidden).toBe(false);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    test.each([
      ['parcel', FAKE_PARCEL],
      ['misdelivery', FAKE_MISDELIVERY],
      ...Object.keys(MESSAGES).map((status) => [status, { status }]),
    ])('lasts the same time for %s', async (_status, body) => {
      respondWith(body);
      chooseAddress('7', '14');
      lever().click();
      // One frame's leeway either side for where the last animation frame falls.
      await advance(SPIN_MS + THUNK_MS - 20);
      expect(result().hidden).toBe(true);
      await advance(60);
      expect(result().hidden).toBe(false);
    });
  });

  describe('result', () => {
    const pull = async (body, httpStatus) => {
      respondWith(body, httpStatus);
      chooseAddress('7', '14');
      lever().click();
      await finishSpin();
    };

    test('shows a parcel as plain text with its line breaks', async () => {
      await pull({ ...FAKE_PARCEL, sender: '<i>Someone</i>', title: '<img src=x>' });
      expect(el('result-text').textContent).toBe('<b>hi</b>\nthere');
      expect(el('result-sender').textContent).toBe('<i>Someone</i>');
      expect(el('result-title').textContent).toBe('<img src=x>');
      expect(result().querySelector('b, i, img')).toBeNull();
      expect(getComputedStyle(el('result-text')).whiteSpace).toBe('pre-wrap');
      expect(el('result-from').hidden).toBe(false);
      expect(result().dataset.outcome).toBe('parcel');
      expect(door('14').classList.contains('is-open')).toBe(true);
    });

    test('shows a misdelivery without a sender', async () => {
      await pull(FAKE_PARCEL);
      await pull(FAKE_MISDELIVERY);
      expect(el('result-text').textContent).toBe(FAKE_MISDELIVERY.text);
      expect(el('result-from').hidden).toBe(true);
      expect(result().textContent).not.toContain(FAKE_PARCEL.sender);
      expect(result().dataset.outcome).toBe('misdelivery');
      expect(door('14').classList.contains('is-open')).toBe(true);
    });

    test.each([
      ['closed', 403],
      ['jammed', 429],
      ['network_down', 503],
      ['invalid', 400],
    ])('shows the %s message and opens no door', async (status, httpStatus) => {
      await pull({ status }, httpStatus);
      expect(el('result-text').textContent).toBe(MESSAGES[status]);
      expect(result().dataset.outcome).toBe('fault');
      expect(document.querySelector('.is-open')).toBeNull();
      expect(lever().getAttribute('aria-disabled')).toBeNull();
    });

    test.each([
      ['an unknown status', { status: 'toString' }],
      ['an empty body', null],
    ])('treats %s as network down', async (_name, body) => {
      await pull(body);
      expect(el('result-text').textContent).toBe(MESSAGES.network_down);
    });

    test('shows network down when the request fails, and frees the lever', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
      chooseAddress('7', '14');
      lever().click();
      await advance(SPIN_MS / 2);
      expect(result().hidden).toBe(true);
      await finishSpin();
      expect(el('result-text').textContent).toBe(MESSAGES.network_down);
      lever().click();
      expect(fetch).toHaveBeenCalledTimes(2);
      await finishSpin();
    });

    test('gives up on a request that never answers', async () => {
      const answer = holdResponse();
      chooseAddress('7', '14');
      lever().click();
      await advance(TIMEOUT_MS + THUNK_MS + 100);
      expect(el('result-text').textContent).toBe(MESSAGES.network_down);
      expect(lever().getAttribute('aria-disabled')).toBeNull();
      // A late answer is ignored.
      answer(FAKE_PARCEL);
      await advance(100);
      expect(el('result-text').textContent).toBe(MESSAGES.network_down);
    });

    test('is announced and takes focus', async () => {
      const status = el('console-status');
      expect(status.getAttribute('role')).toBe('status');
      await pull(FAKE_PARCEL);
      expect(status.textContent).toContain('DOOR 14');
      expect(document.activeElement).toBe(result());
      expect(result().getAttribute('aria-labelledby')).toContain('result-title');
    });

    test('is read from its top, however long it is', async () => {
      const focus = jest.spyOn(result(), 'focus');
      await pull(FAKE_PARCEL);
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(Element.prototype.scrollIntoView.mock.contexts.at(-1)).toBe(result());
      expect(Element.prototype.scrollIntoView).toHaveBeenLastCalledWith({ block: 'start' });
    });

    test('clears for the next pull', async () => {
      await pull(FAKE_PARCEL);
      lever().click();
      expect(result().hidden).toBe(true);
      expect(document.querySelector('.is-open')).toBeNull();
      await finishSpin();
    });

    test.each([
      ['hub', () => typeHub('8')],
      ['door', () => door('20').click()],
    ])('clears when the %s changes', async (_name, changeAddress) => {
      await pull(FAKE_PARCEL);
      changeAddress();
      expect(result().hidden).toBe(true);
      expect(document.querySelector('.is-open, .is-lit')).toBeNull();
    });

    test('stays when the same door is pressed again', async () => {
      await pull(FAKE_PARCEL);
      door('14').click();
      expect(result().hidden).toBe(false);
    });

    test('leaves nothing in browser storage', async () => {
      await pull(FAKE_PARCEL);
      expect(localStorage).toHaveLength(0);
      expect(sessionStorage).toHaveLength(0);
      expect(el('hub-input').getAttribute('autocomplete')).toBe('off');
    });
  });

  test('the hub region sets data-region on the page', () => {
    for (const [hub, region, name] of [
      ['200', 'everywhere', 'CITY OF EVERYWHERE'],
      ['201', 'there', 'TOWN OF THERE'],
      ['301', 'village', 'VIRTUE VILLAGES'],
      ['353', 'dead', 'DEAD ZONES'],
    ]) {
      typeHub(hub);
      expect(document.body.dataset.region).toBe(region);
      expect(el('region-readout').textContent).toBe(name);
    }
    typeHub('');
    expect(document.body.hasAttribute('data-region')).toBe(false);
  });

  test('the page is not indexed', () => {
    expect(document.querySelector('meta[name="robots"]').content).toBe('noindex');
  });
});
