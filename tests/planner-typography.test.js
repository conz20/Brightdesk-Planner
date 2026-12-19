'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const service = require('../src/planner-service');
const {
  FONT_FAMILIES,
  normalizeFontFamily,
  fontFamilyLabel,
  fontFamilyStack,
  setPlanFontFamily,
  getPlanFontFamily
} = require('../src/planner-typography');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('allows eight bundled font families and five Aptos system-only families', () => {
  for (const family of [
    'Inter', 'Roboto', 'Open Sans', 'IBM Plex Sans', 'Playfair Display',
    'Archivo', 'Geist Mono', 'Carter One', 'Aptos', 'Aptos Display',
    'Aptos Mono', 'Aptos Narrow', 'Aptos Serif'
  ]) {
    assert.equal(normalizeFontFamily(family), family);
    assert.ok(FONT_FAMILIES.includes(family));
  }
});

test('accepts any font on the computer or in the Brightdesk font list, in any language', () => {
  for (const family of ['Calibri', 'Noto Sans JP', 'Khmer Busra', 'M PLUS 1p', 'メイリオ']) assert.equal(normalizeFontFamily(family), family);
});

test('rejects unsafe CSS font-family values', () => {
  for (const value of ['Inter"; color: red', 'url(javascript:alert(1))', 'Inter; background:url(x)', '', null, 42]) {
    assert.equal(normalizeFontFamily(value), null);
  }
});

test('labels Aptos families as locally installed system fonts', () => {
  for (const family of ['Aptos', 'Aptos Display', 'Aptos Mono', 'Aptos Narrow', 'Aptos Serif']) {
    assert.equal(fontFamilyLabel(family), family + ' (system font, if installed)');
  }
  assert.equal(fontFamilyLabel('Inter'), 'Inter');
  assert.equal(fontFamilyLabel('Inter"; color: red'), '');
});

test('builds safe local font stacks with Inter fallback', () => {
  assert.equal(fontFamilyStack('Roboto'), '"Roboto", "Inter", system-ui, sans-serif');
  assert.equal(fontFamilyStack('Aptos Display'), '"Aptos Display", "Inter", system-ui, sans-serif');
  assert.equal(fontFamilyStack('bad;value'), '"Inter", system-ui, sans-serif');
});

test('saves a plan font preference without changing buckets or tasks', () => {
  let plan = service.createPlan({ title: 'Launch plan', description: 'Prepare the release.' }, { now: '2026-12-14T00:00:00.000Z', id: 'plan-1', bucketId: 'bucket-1' });
  plan = service.addTask(plan, { title: 'Prepare installers', bucketId: 'bucket-1' }, { now: '2026-12-14T00:01:00.000Z', id: 'task-1' });
  const updated = setPlanFontFamily(plan, 'IBM Plex Sans');
  assert.equal(updated.fontFamily, 'IBM Plex Sans');
  assert.deepEqual(updated.buckets, plan.buckets);
  assert.deepEqual(updated.tasks, plan.tasks);
  assert.equal(plan.fontFamily, undefined);
  assert.equal(getPlanFontFamily(updated), 'IBM Plex Sans');
});

test('plan font preference survives existing service updates and local JSON persistence', () => {
  let plan = service.createPlan({ title: 'Launch plan' }, { now: '2026-12-14T00:00:00.000Z', id: 'plan-2' });
  plan = setPlanFontFamily(plan, 'Playfair Display');
  plan = service.updatePlan(plan, { description: 'Updated plan description' }, { now: '2026-12-14T00:01:00.000Z' });
  const restored = JSON.parse(JSON.stringify(plan));
  assert.equal(restored.fontFamily, 'Playfair Display');
  assert.equal(restored.description, 'Updated plan description');
});

test('normalizes untrusted imported plan font values before applying display styles', () => {
  assert.equal(getPlanFontFamily({ fontFamily: 'Carter One' }), 'Carter One');
  assert.equal(getPlanFontFamily({ fontFamily: 'url(javascript:alert(1))' }), null);
  assert.equal(getPlanFontFamily({}), null);
});

test('Planner loads typography support and applies the saved family to the plan board', () => {
  const html = read('src/index.html');
  const workspace = read('src/planner-workspace.js');
  const css = read('src/styles.css');
  assert.ok(html.indexOf('planner-typography.js') >= 0);
  assert.ok(html.indexOf('planner-typography.js') < html.indexOf('planner-workspace.js'));
  assert.ok(html.includes('id="planner-font-family"'));
  assert.ok(workspace.includes('plannerTypography.setPlanFontFamily('));
  assert.ok(workspace.includes('BrightdeskDocumentText.paint('));
  assert.match(css, /\.planner-font-setting/);
});

test('Planner README documents saved plan typography and the Aptos local-only boundary', () => {
  const readme = read('README.md');
  assert.match(readme, /choose a font family for each plan/i);
  assert.match(readme, /Aptos is local-system only/i);
  for (const family of ['Aptos', 'Aptos Display', 'Aptos Mono', 'Aptos Narrow', 'Aptos Serif']) {
    assert.ok(readme.includes(family), 'README should name ' + family);
  }
  assert.match(readme, /does not copy, redistribute, embed or install/i);
});
