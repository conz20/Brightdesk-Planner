"use strict";

// The views and the font boxes share one line, and an open task pane takes 290 pixels of it.
// How much they need depends on the plan's name and the language, so no window width is safe to assume.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const styles = fs.readFileSync(
  path.join(__dirname, "..", "src", "planner-more.css"),
  "utf8",
);
const always = styles.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");

// The widths between which a rule holds.
const between = (rule) => {
  const found = [
    ...styles.matchAll(/@media ([^{]*)\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g),
  ].find(([, , rules]) => rules.includes(rule));
  assert.ok(found, `missing: ${rule}`);
  const edge = (name) =>
    Number(found[1].match(new RegExp(`${name}-width: (\\d+)px`))?.[1] ?? 0);
  return { from: edge("min"), to: edge("max") };
};

test("the views and font boxes may wrap at every window width, with the task pane open or closed", () => {
  assert.match(
    always,
    /html\.bd-planner \.planner-heading \{ flex-wrap: wrap;/,
  );
});

test("the views themselves go onto more lines, because their names are longer in many languages", () => {
  // In French, Tamil, Greek and others the eight views alone are wider than the room beside the task pane.
  assert.match(
    always,
    /html\.bd-planner \.planner-views \{ flex: 1 1 auto; flex-wrap: wrap; min-width: 0; \}/,
  );
});

test("the two font boxes sit in one group, so they never end up on different lines", () => {
  const layout = fs.readFileSync(
    path.join(__dirname, "..", "src", "planner-window.js"),
    "utf8",
  );
  assert.match(
    layout,
    /views\.after\(make\('div', \{ className: 'planner-fonts' \}, \[\.\.\.panel\.querySelectorAll\('\.planner-heading > \.planner-font-setting'\)\]\)\)/,
  );
  assert.match(always, /html\.bd-planner \.planner-fonts \{ display: flex;/);
});

for (const [state, pane, extra] of [
  ["closed", "", 0],
  ["open", ".has-pane ", 290],
]) {
  test(`with the task pane ${state}, the labels move on top before the boxes move down`, () => {
    // Narrow: the boxes are on their own line, labels beside them. Middle: labels on top to save room. Wide: labels beside.
    const narrow = between(
      `html.bd-planner ${pane}.planner-font-setting { flex-wrap: nowrap; width: auto; }`,
    );
    const middle = between(
      `html.bd-planner ${pane}.planner-font-setting { width: min-content; }`,
    );
    assert.deepEqual(narrow, { from: 0, to: 1373 + extra });
    assert.deepEqual(middle, { from: 1374 + extra, to: 1510 + extra });
  });
}

test('the font boxes stack when both together are wider than the line', () => {
  const styles = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'planner-more.css'), 'utf8');
  const [, rule] = styles.match(/html\.bd-planner \.planner-fonts \{([^}]*)\}/);
  assert.match(rule, /flex-wrap: wrap;/);
  assert.match(rule, /row-gap: 8px;/);
});
