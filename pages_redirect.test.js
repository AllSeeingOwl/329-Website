const fs = require('fs');
const path = require('path');

const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');

const script = /<script>([\s\S]*?)<\/script>/.exec(read('.github/pages-redirect/index.html'))[1];

const forward = (pathname, search = '', hash = '') => {
  const replace = jest.fn();
  new Function('location', script)({ pathname, search, hash, replace });
  return replace.mock.calls[0][0];
};

describe('GitHub Pages', () => {
  it('publishes only the redirect, never the site', () => {
    const workflow = read('.github/workflows/static.yml');
    expect(workflow.match(/^\s*path:.*$/gm)).toEqual(["          path: './_site'"]);
    expect(workflow.match(/^\s*cp .*$/gm)).toEqual([
      '          cp .github/pages-redirect/index.html _site/index.html',
      '          cp .github/pages-redirect/index.html _site/404.html',
    ]);
  });

  it.each([
    ['/329-Website/', ''],
    ['/329-Website', ''],
    ['/329-Website/index.html', ''],
    ['/329-Website/System%20Override.html', 'system-override'],
    ['/329-Website/mltk-five-finger-wheel.html', 'mltk-five-finger-wheel'],
    ['/329-Website/UNCUT_PUZZLE.pdf', 'UNCUT_PUZZLE.pdf'],
    ['/329-Website//evil.example/x', 'evil.example/x'],
  ])('forwards %s to the real site', (from, to) => {
    expect(forward(from)).toBe(`https://3minsto9.co.uk/${to}`);
  });

  it('keeps the query and fragment', () => {
    expect(forward('/329-Website/system-override', '?a=1', '#b')).toBe(
      'https://3minsto9.co.uk/system-override?a=1#b'
    );
  });
});
