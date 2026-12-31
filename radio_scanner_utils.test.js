/**
 * @jest-environment jsdom
 */

const {
  generateStatic,
  chars,
  setupRadioScanner,
  SETTLE_DELAY_MS,
} = require('./public/radio_scanner_utils');

describe('generateStatic', () => {
  test('generates a string of the requested length', () => {
    expect(generateStatic(10)).toHaveLength(10);
    expect(generateStatic(0)).toHaveLength(0);
    expect(generateStatic(100)).toHaveLength(100);
  });

  test('only contains characters from the chars set', () => {
    const result = generateStatic(1000);
    for (let char of result) {
      expect(chars).toContain(char);
    }
  });

  test('returns empty string for negative length', () => {
    expect(generateStatic(-5)).toBe('');
  });

  test('is somewhat random (consecutive calls with same length produce different results)', () => {
    const result1 = generateStatic(50);
    const result2 = generateStatic(50);
    expect(result1).not.toBe(result2);
  });

  describe('boundary conditions with mocked crypto.getRandomValues', () => {
    let originalGetRandomValues;

    beforeEach(() => {
      originalGetRandomValues = globalThis.crypto.getRandomValues;
    });

    afterEach(() => {
      globalThis.crypto.getRandomValues = originalGetRandomValues;
    });

    test('uses the first character when crypto returns 0', () => {
      globalThis.crypto.getRandomValues = jest.fn((array) => {
        array.fill(0);
        return array;
      });
      const expectedChar = chars.charAt(0);
      expect(generateStatic(5)).toBe(expectedChar.repeat(5));
      expect(globalThis.crypto.getRandomValues).toHaveBeenCalled();
    });

    test('uses the last character when crypto returns multiple of chars.length - 1', () => {
      globalThis.crypto.getRandomValues = jest.fn((array) => {
        array.fill(chars.length - 1);
        return array;
      });
      const expectedChar = chars.charAt(chars.length - 1);
      expect(generateStatic(5)).toBe(expectedChar.repeat(5));
      expect(globalThis.crypto.getRandomValues).toHaveBeenCalled();
    });

    test('uses a character in the middle when crypto returns a specific index', () => {
      const middleIndex = Math.floor(chars.length / 2);
      globalThis.crypto.getRandomValues = jest.fn((array) => {
        array.fill(middleIndex);
        return array;
      });
      const expectedChar = chars.charAt(middleIndex);
      expect(generateStatic(5)).toBe(expectedChar.repeat(5));
      expect(globalThis.crypto.getRandomValues).toHaveBeenCalled();
    });
  });
});

describe('setupRadioScanner', () => {
  let slider;
  let display;
  let output;
  let radioBody;
  let status;
  let audioContainer;
  let audioSource;
  let audio;

  const TRANSCRIPT = '[FREQUENCY: TEST // BROADCAST]\nOLLIE RADIAN: "Dig it!"';

  const respondWith = (body, httpStatus = 200) => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      status: httpStatus,
      json: () => Promise.resolve(body),
    });
  };

  const tuneTo = async (rawValue) => {
    slider.value = rawValue;
    slider.dispatchEvent(new Event('input'));
    jest.advanceTimersByTime(SETTLE_DELAY_MS);
    // Let the mocked fetch and json() promises resolve.
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  };

  beforeEach(() => {
    document.body.innerHTML = `
            <div id="radio-body">
                <p id="freq-display"></p>
                <input type="range" id="freq-slider" min="880" max="1080" value="880">
                <div id="transmission-output"></div>
                <p id="radio-status"></p>
                <div id="audio-container" style="display:none">
                  <audio id="intercept-audio"><source src="" id="audio-source" /></audio>
                </div>
                <button type="button" id="next-broadcast" hidden></button>
            </div>
        `;

    slider = document.getElementById('freq-slider');
    display = document.getElementById('freq-display');
    output = document.getElementById('transmission-output');
    radioBody = document.getElementById('radio-body');
    status = document.getElementById('radio-status');
    audioContainer = document.getElementById('audio-container');
    audioSource = document.getElementById('audio-source');
    audio = document.getElementById('intercept-audio');
    audio.play = jest.fn().mockResolvedValue(undefined);
    audio.pause = jest.fn();
    audio.load = jest.fn();

    respondWith({ status: 'static' });
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
    delete globalThis.fetch;
  });

  test('does nothing if elements are missing', () => {
    document.body.innerHTML = ''; // clear DOM
    setupRadioScanner();
    // Nothing should throw
  });

  test('shows static and updates aria-valuetext as the dial moves', () => {
    setupRadioScanner();
    expect(slider.getAttribute('aria-valuetext')).toBe('88.0 MHz');

    slider.value = '1046';
    slider.dispatchEvent(new Event('input'));

    expect(display.textContent).toBe('104.6');
    expect(slider.getAttribute('aria-valuetext')).toBe('104.6 MHz');
    expect(radioBody.classList.contains('locked-in')).toBe(false);
    expect(output.classList.contains('anim-shake')).toBe(true);
    expect(output.textContent.length).toBeGreaterThan(0);
  });

  test('asks the server only once the dial settles', async () => {
    setupRadioScanner();
    for (const value of ['900', '950', '1000']) {
      slider.value = value;
      slider.dispatchEvent(new Event('input'));
      jest.advanceTimersByTime(100);
    }
    expect(globalThis.fetch).not.toHaveBeenCalled();

    jest.advanceTimersByTime(SETTLE_DELAY_MS);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = globalThis.fetch.mock.calls[0];
    expect(url).toBe('/api/radio/tune');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ frequency: '100.0' });
  });

  test('stays on static when the server answers static', async () => {
    setupRadioScanner();
    await tuneTo('920');
    expect(radioBody.classList.contains('locked-in')).toBe(false);
    expect(audioContainer.style.display).toBe('none');
  });

  test('locks in, types the server transcript and plays the intercept', async () => {
    respondWith({ status: 'locked_in', transcript: TRANSCRIPT, audioUrl: '/intercept.mp3' });
    setupRadioScanner();
    await tuneTo('1049');

    expect(radioBody.classList.contains('locked-in')).toBe(true);
    expect(output.classList.contains('anim-shake')).toBe(false);
    expect(audioSource.getAttribute('src')).toBe('/intercept.mp3');
    expect(audioContainer.style.display).toBe('block');
    expect(audio.play).toHaveBeenCalled();
    expect(status.textContent).toContain('Signal locked');

    jest.advanceTimersByTime(10 * 1200);
    expect(output.textContent).toBe(TRANSCRIPT);
    expect(localStorage.getItem('radio_intercepted')).toBe('true');
  });

  test('does not mark the radio milestone when the dial only finds static', async () => {
    localStorage.removeItem('radio_intercepted');
    setupRadioScanner();
    await tuneTo('920');
    expect(localStorage.getItem('radio_intercepted')).toBeNull();
  });

  test('drops the lock and the audio when tuned away', async () => {
    respondWith({ status: 'locked_in', transcript: TRANSCRIPT, audioUrl: '/intercept.mp3' });
    setupRadioScanner();
    await tuneTo('1049');

    slider.value = '1080';
    slider.dispatchEvent(new Event('input'));
    expect(radioBody.classList.contains('locked-in')).toBe(false);
    expect(audioContainer.style.display).toBe('none');
    expect(audio.pause).toHaveBeenCalled();
    expect(status.textContent).toBe('');
  });

  test('ignores an answer for a frequency the dial has already left', async () => {
    let resolveFetch;
    globalThis.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );
    setupRadioScanner();
    slider.value = '1049';
    slider.dispatchEvent(new Event('input'));
    jest.advanceTimersByTime(SETTLE_DELAY_MS);

    slider.value = '950';
    slider.dispatchEvent(new Event('input'));
    resolveFetch({
      status: 200,
      json: () => Promise.resolve({ status: 'locked_in', transcript: TRANSCRIPT }),
    });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(radioBody.classList.contains('locked-in')).toBe(false);
  });

  test('tells an unlicensed reader to enter the zine serial', async () => {
    respondWith({ status: 'no_licence' }, 403);
    setupRadioScanner();
    await tuneTo('1049');
    expect(output.textContent).toContain('RECEIVER UNLICENSED');
    expect(status.textContent).toContain('RECEIVER UNLICENSED');
    expect(radioBody.classList.contains('locked-in')).toBe(false);
  });

  test('shows the jammed notice when rate limited', async () => {
    respondWith({ status: 'jammed' }, 429);
    setupRadioScanner();
    await tuneTo('1049');
    expect(output.textContent).toContain('SIGNAL JAMMED');
  });

  test('keeps the static when the network fails', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    setupRadioScanner();
    await tuneTo('1049');
    expect(radioBody.classList.contains('locked-in')).toBe(false);
    expect(output.classList.contains('anim-shake')).toBe(true);
  });

  test('hides the player if the intercept file will not load', async () => {
    respondWith({ status: 'locked_in', transcript: TRANSCRIPT, audioUrl: '/intercept.mp3' });
    setupRadioScanner();
    await tuneTo('1049');
    expect(audioContainer.style.display).toBe('block');
    audioSource.dispatchEvent(new Event('error'));
    expect(audioContainer.style.display).toBe('none');
  });

  describe('next broadcast', () => {
    const NEXT = { title: 'ROGUE RELAY', transcript: 'OLLIE: "Pew! Pew!"', audioUrl: '/next.mp3' };
    let button;

    const lockIn = async (extra) => {
      respondWith({
        status: 'locked_in',
        transcript: TRANSCRIPT,
        audioUrl: '/intercept.mp3',
        ...extra,
      });
      setupRadioScanner();
      await tuneTo('1049');
    };

    beforeEach(() => {
      button = document.getElementById('next-broadcast');
    });

    test('stays hidden when the server offers none', async () => {
      await lockIn();
      expect(button.hidden).toBe(true);
    });

    test('is offered, then plays the new recording and types its transcript', async () => {
      await lockIn({ nextBroadcast: NEXT });
      expect(button.hidden).toBe(false);
      expect(button.textContent).toContain(NEXT.title);

      button.click();
      expect(audioSource.getAttribute('src')).toBe('/next.mp3');
      expect(audio.play).toHaveBeenCalledTimes(2);
      expect(status.textContent).toContain(NEXT.title);
      jest.advanceTimersByTime(10 * 1200);
      expect(output.textContent).toBe(NEXT.transcript);
    });

    test('goes away, with its audio, when the dial moves', async () => {
      await lockIn({ nextBroadcast: NEXT });
      button.click();
      audio.pause.mockClear();
      slider.value = '900';
      slider.dispatchEvent(new Event('input'));
      expect(button.hidden).toBe(true);
      expect(audio.pause).toHaveBeenCalled();
      expect(audioContainer.style.display).toBe('none');
    });

    test('keeps the transcript when the recording will not load', async () => {
      await lockIn({ nextBroadcast: NEXT });
      button.click();
      audioSource.dispatchEvent(new Event('error'));
      jest.advanceTimersByTime(10 * 1200);
      expect(audioContainer.style.display).toBe('none');
      expect(output.textContent).toBe(NEXT.transcript);
    });

    test('tries a missing recording again instead of showing a dead player', async () => {
      await lockIn({ nextBroadcast: NEXT });
      button.click();
      audioSource.dispatchEvent(new Event('error'));
      audio.load.mockClear();
      button.click();
      expect(audio.load).toHaveBeenCalledTimes(1);
    });
  });
});
