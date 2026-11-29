'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src', 'styles.css'), 'utf8');
const packageJson = require('../package.json');
const markPath = path.join(root, 'src', 'assets', 'brand', 'brightdesk-mark.svg');

test('Brightdesk mark is present inside the packaged source tree', () => {
  assert.ok(fs.existsSync(markPath), 'missing src/assets/brand/brightdesk-mark.svg');
  assert.match(fs.readFileSync(markPath, 'utf8').trimStart(), /^<svg\\b/);
  assert.ok(packageJson.build.files.includes('src/**/*'), 'the packaged files must include src assets');
});

test('sidebar branding and favicon use the same local Brightdesk mark', () => {
  assert.match(html, /<link rel="icon" type="image\\/svg\\+xml" href="assets\\/brand\\/brightdesk-mark\\.svg"\\s*\\/>/);
  assert.match(html, /<img class="brand-mark-image" src="assets\\/brand\\/brightdesk-mark\\.svg" alt="Brightdesk" width="38" height="38"\\s*\\/>/);
  assert.doesNotMatch(html, /<div class="brand-mark">B<\\/div>/);
});

test('sidebar mark image keeps the existing 38-pixel brand slot', () => {
  assert.match(css, /\\.brand-mark-image\\{[^}]*width:38px[^}]*height:38px[^}]*\\}/);
});
