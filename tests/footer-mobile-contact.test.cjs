const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const footer = fs.readFileSync(
  path.join(__dirname, '..', 'app', 'src', 'components', 'Footer.tsx'),
  'utf8'
);

test('mobile footer exposes desktop-style contact details', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'app/src/components/footer.module.css'), 'utf8');
  assert.match(footer, /className=\{styles\.grid\}/);
  assert.match(css, /@media \(max-width: 479px\)\s*\{\s*\.grid\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(footer, /href={`tel:\$\{settings\.contactPhone\}`}/);
  assert.match(footer, /\{t\("footer\.contact"\)\}/);
  assert.match(footer, /href={`mailto:\$\{settings\.contactEmail\}`}/);
  assert.match(footer, /settings\.contactTwitter/);
});
