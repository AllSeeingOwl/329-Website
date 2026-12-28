// The page only knows how the lockers look. What is behind a door is decided server-side
// (/api/biribi/pull), and neither addresses nor results are kept in the browser.
const PULL_ENDPOINT = '/api/biribi/pull';
const PULL_TIMEOUT_MS = 10000;
const HUB_COUNT = 380;

const DEFAULT_SPIN_MS = 2600;
// How many doors the lights pass on the way to the chosen one (a lap and a bit).
const LIGHT_STEPS = 52;
// How long the chosen door has the stage before the result appears and takes focus. It outlasts the
// THUNK burst (0.5s in the page's CSS), so the open door is seen, and is the same for every outcome.
const THUNK_MS = 1000;

const REGION_NAMES = {
  everywhere: 'CITY OF EVERYWHERE',
  there: 'TOWN OF THERE',
  village: 'VIRTUE VILLAGES',
  dead: 'DEAD ZONES',
};

const FAULT_MESSAGES = {
  closed: 'THIS HUB HAS NOT BEEN COMMISSIONED. PLEASE DO NOT QUEUE.',
  jammed: 'LEVER JAMMED. THE CROUPIER ASKS THAT YOU STEP BACK FOR A WHILE.',
  network_down: 'NETWORK DOWN. YOUR PARCEL IS PROBABLY FINE. TRY AGAIN SHORTLY.',
  invalid: 'NO SUCH ADDRESS. HUBS RUN FROM 1 TO 380.',
};

function numberedDoor(number) {
  return {
    id: String(number),
    colour: number % 2 === 1 ? 'red' : 'black',
    size: number <= 12 ? 'small' : number <= 24 ? 'medium' : 'large',
  };
}

const DOORS = [
  { id: '00', colour: 'green', size: 'vault', name: 'THE VAULT' },
  { id: '0', colour: 'green', size: 'tower', name: 'THE TOWER' },
  ...Array.from({ length: 36 }, (_, i) => numberedDoor(i + 1)),
];

// Same ranges as the server (src/biribiMisdeliveries.ts); null for a hub that does not exist.
function regionForHub(hub) {
  if (!Number.isInteger(hub) || hub < 1 || hub > HUB_COUNT) return null;
  if (hub <= 200) return 'everywhere';
  if (hub <= 300) return 'there';
  if (hub <= 352) return 'village';
  return 'dead';
}

function parseHub(value) {
  const digits = value.trim();
  if (!/^\d+$/.test(digits)) return null;
  const hub = Number(digits);
  return regionForHub(hub) ? hub : null;
}

function buildDoor({ id, colour, size, name }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'door';
  button.dataset.door = id;
  button.dataset.colour = colour;
  button.dataset.size = size;
  button.setAttribute('aria-label', `Door ${id}, ${colour}, ${size}`);
  button.setAttribute('aria-pressed', 'false');

  const face = document.createElement('span');
  face.className = 'door-face';
  const number = document.createElement('span');
  number.className = 'door-number';
  number.textContent = id;
  face.appendChild(number);
  if (name) {
    const plate = document.createElement('span');
    plate.className = 'door-name';
    plate.textContent = name;
    face.appendChild(plate);
  }
  button.appendChild(face);
  return button;
}

// Runs the lights past the doors, slowing down, and resolves once they stop on `targetIndex`.
function runLights(targetIndex, spinMs, light) {
  return new Promise((resolve) => {
    let startTime = null;
    function frame(now) {
      if (startTime === null) startTime = now;
      const progress = Math.min((now - startTime) / spinMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const stepsLeft = progress === 1 ? 0 : Math.ceil((1 - eased) * LIGHT_STEPS);
      light((targetIndex - stepsLeft + LIGHT_STEPS * DOORS.length) % DOORS.length);
      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPull(address, signal) {
  try {
    const response = await fetch(PULL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(address),
      signal,
    });
    const data = await response.json();
    if (data.status === 'parcel' || data.status === 'misdelivery') return data;
    if (Object.hasOwn(FAULT_MESSAGES, data.status)) return { status: data.status };
  } catch {
    // Unreachable, or not an answer from the locker network.
  }
  return { status: 'network_down' };
}

// Always settles, and never rejects, so a pull cannot leave the lever stuck.
async function requestPull(address) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ status: 'network_down' });
    }, PULL_TIMEOUT_MS);
  });
  const outcome = await Promise.race([fetchPull(address, controller.signal), timeout]);
  clearTimeout(timer);
  return outcome;
}

function setupBiribiLockers({ spinMs = DEFAULT_SPIN_MS } = {}) {
  const bank = document.getElementById('locker-bank');
  const consoleForm = document.getElementById('croupier');
  const hubInput = document.getElementById('hub-input');
  const doorReadout = document.getElementById('door-readout');
  const doorDetail = document.getElementById('door-detail');
  const regionReadout = document.getElementById('region-readout');
  const statusEl = document.getElementById('console-status');
  const lever = document.getElementById('lever');
  const result = document.getElementById('locker-result');
  const resultKicker = document.getElementById('result-kicker');
  const resultAddress = document.getElementById('result-address');
  const resultTitle = document.getElementById('result-title');
  const resultFrom = document.getElementById('result-from');
  const resultSender = document.getElementById('result-sender');
  const resultText = document.getElementById('result-text');

  if (!bank || !consoleForm || !hubInput || !lever || !result) return;

  const buttons = DOORS.map(buildDoor);
  const fragment = document.createDocumentFragment();
  buttons.forEach((button) => fragment.appendChild(button));
  bank.appendChild(fragment);

  let chosenIndex = null;
  let litButton = null;
  let openButton = null;
  let pulling = false;

  function say(message) {
    // Rewriting the same text would make a screen reader repeat it.
    if (statusEl.textContent !== message) statusEl.textContent = message;
  }

  function light(index) {
    const next = index === null ? null : buttons[index];
    if (next === litButton) return;
    if (litButton) litButton.classList.remove('is-lit', 'is-thunk');
    if (next) next.classList.add('is-lit');
    litButton = next;
  }

  function closeDoor() {
    if (openButton) openButton.classList.remove('is-open');
    openButton = null;
    light(null);
  }

  function clearResult() {
    closeDoor();
    result.hidden = true;
  }

  function refreshConsole() {
    const typed = hubInput.value.trim();
    const hub = parseHub(typed);
    const region = regionForHub(hub);
    const isBadHub = typed !== '' && hub === null;

    if (region) {
      document.body.dataset.region = region;
    } else {
      delete document.body.dataset.region;
    }
    if (region) {
      regionReadout.textContent = REGION_NAMES[region];
    } else {
      regionReadout.textContent = isBadHub ? 'HUB NOT RECOGNISED' : 'NO HUB ENTERED';
    }

    if (isBadHub) {
      hubInput.setAttribute('aria-invalid', 'true');
    } else {
      hubInput.removeAttribute('aria-invalid');
    }
    lever.disabled = hub === null || chosenIndex === null;

    if (isBadHub) {
      say(FAULT_MESSAGES.invalid);
    } else if (hub === null) {
      say('ENTER YOUR HUB NUMBER.');
    } else if (chosenIndex === null) {
      say('CHOOSE YOUR DOOR.');
    } else {
      say('ADDRESS ACCEPTED. PULL THE LEVER.');
    }
  }

  function chooseDoor(index) {
    if (index === chosenIndex) return;
    if (chosenIndex !== null) buttons[chosenIndex].setAttribute('aria-pressed', 'false');
    chosenIndex = index;
    buttons[index].setAttribute('aria-pressed', 'true');

    const { id, colour, size } = DOORS[index];
    doorReadout.textContent = id;
    doorDetail.textContent = `${colour} / ${size}`.toUpperCase();
    clearResult();
    refreshConsole();
  }

  function setPulling(isPulling) {
    pulling = isPulling;
    // Not `disabled`: that would drop keyboard focus from the lever mid-pull.
    if (isPulling) {
      lever.setAttribute('aria-disabled', 'true');
    } else {
      lever.removeAttribute('aria-disabled');
    }
    lever.classList.toggle('is-pulled', isPulling);
    bank.classList.toggle('is-spinning', isPulling);
    hubInput.readOnly = isPulling;
  }

  // On a phone the doors are off screen when the lever is in reach.
  function bringDoorsIntoView(button) {
    const target = bank.offsetHeight <= window.innerHeight ? bank : button;
    target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openLitDoor() {
    openButton = litButton;
    openButton.classList.add('is-open');
  }

  function showOutcome(outcome, hub, doorId) {
    const isParcel = outcome.status === 'parcel';
    const isFault = Object.hasOwn(FAULT_MESSAGES, outcome.status);

    result.dataset.outcome = isFault ? 'fault' : outcome.status;
    resultAddress.textContent = `HUB ${hub} / DOOR ${doorId}`;
    resultFrom.hidden = !isParcel;
    // Always textContent: parcel wording is the owner's plain text, never markup.
    resultSender.textContent = isParcel ? outcome.sender : '';

    if (isFault) {
      closeDoor();
      resultKicker.textContent = 'SERVICE NOTICE';
      resultTitle.textContent = 'NO DOOR OPENED';
      resultText.textContent = FAULT_MESSAGES[outcome.status];
      say('NO DOOR OPENED.');
    } else {
      resultKicker.textContent = isParcel ? 'PARCEL RELEASED' : 'CONTENTS OF LOCKER';
      resultTitle.textContent = isParcel ? outcome.title : 'MISDELIVERY';
      resultText.textContent = outcome.text;
    }

    result.hidden = false;
    // Focus alone would centre a long parcel and leave its heading above the screen.
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });
  }

  async function pull() {
    const hub = parseHub(hubInput.value);
    if (pulling || hub === null || chosenIndex === null) return;

    const targetIndex = chosenIndex;
    const doorId = DOORS[targetIndex].id;
    const skipLights = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setPulling(true);
    clearResult();
    say('STAND CLEAR OF THE DOORS.');

    try {
      const request = requestPull({ hub, door: doorId });
      if (skipLights) {
        light(targetIndex);
      } else {
        bringDoorsIntoView(buttons[targetIndex]);
        await runLights(targetIndex, spinMs, light);
      }
      buttons[targetIndex].classList.add('is-thunk');
      say(`DOOR ${doorId}. THE CROUPIER IS LOOKING.`);

      const outcome = await request;
      if (!Object.hasOwn(FAULT_MESSAGES, outcome.status)) {
        openLitDoor();
        say(`DOOR ${doorId} IS OPEN.`);
      }
      if (!skipLights) await wait(THUNK_MS);
      showOutcome(outcome, hub, doorId);
    } finally {
      setPulling(false);
    }
  }

  bank.addEventListener('click', (event) => {
    const button = event.target.closest('.door');
    if (button && !pulling) chooseDoor(buttons.indexOf(button));
  });
  hubInput.addEventListener('input', () => {
    clearResult();
    refreshConsole();
  });
  // A form, so Enter in the hub field pulls the lever too.
  consoleForm.addEventListener('submit', (event) => {
    event.preventDefault();
    pull();
  });

  refreshConsole();
}

if (typeof window !== 'undefined') {
  window.setupBiribiLockers = setupBiribiLockers;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { regionForHub, setupBiribiLockers, THUNK_MS };
}
