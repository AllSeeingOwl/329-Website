/**
 * @jest-environment jsdom
 */
const fs = require('fs');
const path = require('path');
const { setupOrientationTape } = require('./public/orientation_tape_utils');

const PAGE = fs.readFileSync(path.join(__dirname, 'public/mltk-customer-service.html'), 'utf8');

describe('MLTK orientation tape', () => {
  let sides;
  let players;

  beforeEach(() => {
    const page = new DOMParser().parseFromString(PAGE, 'text/html');
    document.body.innerHTML = page.querySelector('.orientation-tape').outerHTML;
    sides = [...document.querySelectorAll('[data-tape-side]')];
    players = sides.map((side) => side.querySelector('audio'));
    players.forEach((player) => {
      player.pause = jest.fn();
    });
    setupOrientationTape();
  });

  test('has a labelled player and a transcript for each side', () => {
    expect(players.map((p) => p.getAttribute('src'))).toEqual([
      '/files/mltk-orientation-side-a.mp3',
      '/files/mltk-orientation-side-b.mp3',
    ]);
    sides.forEach((side) => {
      const label = side.querySelector('audio').getAttribute('aria-labelledby');
      expect(document.getElementById(label)).not.toBeNull();
      expect(side.querySelector('details').textContent).toContain('MLTK:');
    });
  });

  test('starting one side pauses only the other', () => {
    players[1].dispatchEvent(new Event('play'));
    expect(players[0].pause).toHaveBeenCalledTimes(1);
    expect(players[1].pause).not.toHaveBeenCalled();
  });

  test('a side that will not load loses its player, keeps and opens its transcript', () => {
    players[0].dispatchEvent(new Event('error'));
    expect(players[0].hidden).toBe(true);
    expect(sides[0].querySelector('[role="status"]').textContent).toContain('TRANSCRIPT');
    expect(sides[0].querySelector('details').open).toBe(true);
    expect(players[1].hidden).toBe(false);
  });

  test("marks every one of Beatrix's lines as Team Rabbit's, and none of MLTK's", () => {
    const lines = [...document.querySelectorAll('details p')];
    const beatrix = lines.filter((p) => p.textContent.trim().startsWith('BEATRIX'));
    expect(beatrix).toHaveLength(9);
    expect(document.querySelectorAll('.rogue-line')).toHaveLength(9);
    beatrix.forEach((p) => expect(p.classList.contains('rogue-line')).toBe(true));
  });

  test('gives away neither the scanner frequency nor the zine password', () => {
    expect(PAGE).not.toMatch(/104\.?9|0408/);
  });

  test('the page typing effect leaves the transcripts readable from the start', () => {
    require('./public/msdos_typing_effect');
    const before = sides.map((side) => side.querySelector('details').textContent);
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(sides[0].querySelector('h3').textContent).toBe('');
    expect(sides.map((side) => side.querySelector('details').textContent)).toEqual(before);
  });

  test('does nothing on a page without the tape', () => {
    document.body.innerHTML = '';
    expect(() => setupOrientationTape()).not.toThrow();
  });
});
