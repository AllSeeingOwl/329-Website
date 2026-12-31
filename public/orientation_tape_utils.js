// The orientation cassette on MLTK Customer Service. The recordings are uploaded in the admin panel
// ("Extra files"), so a side may not exist yet: its transcript has to stand on its own.
const TAPE_FAULT_MESSAGE =
  'MAGNETIC MEDIA FAULT. PLEASE CONSULT THE TRANSCRIPT. HAVE A PRODUCTIVE CYCLE.';

function setupOrientationTape() {
  const sides = Array.from(document.querySelectorAll('[data-tape-side]'));
  const players = sides.map((side) => side.querySelector('audio'));

  players.forEach((player, index) => {
    // One cassette, one side at a time.
    player.addEventListener('play', () => {
      players.forEach((other) => {
        if (other !== player) other.pause();
      });
    });

    player.addEventListener('error', () => {
      player.hidden = true;
      sides[index].querySelector('[role="status"]').textContent = TAPE_FAULT_MESSAGE;
      sides[index].querySelector('details').open = true;
    });
  });
}

if (typeof window !== 'undefined') {
  window.setupOrientationTape = setupOrientationTape;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { setupOrientationTape };
}
