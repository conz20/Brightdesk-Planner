'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { PRODUCT_ICON_PATHS, getProductIconPath } = require('../src/app-icons.js');
const PRODUCT_IDS = ['pages','sheets','slides','notes','database','forms','lists','planner','todo','loop'];

test('maps exactly the ten Brightdesk products to local SVG assets', () => {
  assert.deepEqual(Object.keys(PRODUCT_ICON_PATHS), PRODUCT_IDS);
  for (const id of PRODUCT_IDS) {
    const asset = getProductIconPath(id);
    assert.match(asset, /^assets\/product-icons\/[a-z-]+\.svg$/);
    const fullPath = path.join(__dirname, '..', 'src', asset);
    assert.ok(fs.existsSync(fullPath), `Missing packaged icon: ${id}`);
    const svg = fs.readFileSync(fullPath, 'utf8');
    assert.match(svg, /<svg\b/);
    assert.doesNotMatch(svg, /(?:href|src)=["']https?:\/\//i);
  }
});
test('maps internal app IDs to Decks and Workspace artwork', () => {
  assert.equal(getProductIconPath('slides'), 'assets/product-icons/decks.svg');
  assert.equal(getProductIconPath('loop'), 'assets/product-icons/workspace.svg');
});
test('rejects IDs outside the fixed ten-product scope', () => {
  assert.throws(() => getProductIconPath('brightdesk-ai'), RangeError);
  assert.throws(() => getProductIconPath(''), RangeError);
});
test('App Centre and navigation use the local icon registry', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.js'), 'utf8');
  const manager = app.slice(app.indexOf('function renderAppManager'), app.indexOf('function toggleAppInstall'));
  const nav = app.slice(app.indexOf('function syncAppNavigation'), app.indexOf('async function refreshLanguageData'));
  assert.match(manager, /createProductIcon\(item\.id, 'card'\)/);
  assert.doesNotMatch(manager, /item\.icon/);
  assert.match(nav, /createProductIcon\\(item\\.id,\\s*'navigation'\\)/);
  assert.doesNotMatch(nav, /icon\.textContent\s*=\s*item\.icon/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
  assert.ok(html.indexOf('app-icons.js') < html.indexOf('app.js'));
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.ok(pkg.build.files.includes('src/**/*'));
});
