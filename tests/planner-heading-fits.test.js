'use strict';

// The views and the font boxes share one line, and an open task pane takes 290 pixels of it.
// How much they need depends on the plan's name and the language, so no window width is safe to assume.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const styles = fs.readFileSync(path.join(__dirname, '..', 'src', 'planner-more.css'), 'utf8');

test('the views and font boxes may wrap beside the task pane at every window width', () => {
  const always = styles.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
  assert.match(always, /html\.bd-planner \.has-pane \.planner-heading \{ flex-wrap: wrap;/);
});

test('beside the task pane the two font boxes move down together, at 1536 pixels too', () => {
  const limits = [...styles.matchAll(/@media \(max-width: (\d+)px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
  const beside = limits.find(([, , rules]) => rules.includes('.has-pane .planner-font-setting { flex-wrap: nowrap; width: auto; }'));
  assert.ok(beside, 'the font boxes keep their one-line form beside the pane');
  assert.ok(Number(beside[1]) >= 1536, `only up to ${beside[1]} pixels`);
});

test('from there to 1760 pixels the font boxes put their labels on top, so both still fit on the first line', () => {
  const ends = styles.match(/@media \(max-width: (\d+)px\) \{\s*html\.bd-planner \.has-pane \.planner-font-setting \{ flex-wrap: nowrap;/);
  const band = styles.match(/@media \(min-width: (\d+)px\) and \(max-width: 1760px\) \{\s*html\.bd-planner \.has-pane \.planner-font-setting \{ width: min-content; \}/);
  assert.ok(band, 'the font boxes have no middle form');
  assert.equal(Number(band[1]), Number(ends[1]) + 1);
});
