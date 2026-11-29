'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shellCss = fs.readFileSync(path.join(__dirname, '..', 'src', 'product-window.css'), 'utf8');
const scrollPanels = [
  'todo-content',
  'lists-main',
  'forms-main',
  'planner-main',
  'database-main',
  'workspace-main'
];

test('long product work areas remain vertically reachable inside the product window', () => {
  const normalizedCss = shellCss.replace(/\s+/g, ' ').trim();
  for (const panel of scrollPanels) {
    const selector = `html.is-product-window .${panel} {`;
    const start = normalizedCss.indexOf(selector);
    assert.ok(start >= 0, `${panel} must have a bounded product-window scroll rule`);
    const open = normalizedCss.indexOf('{', start);
    const close = normalizedCss.indexOf('}', open);
    assert.ok(close > open, `${panel} scroll rule must be closed`);
    const declarations = normalizedCss.slice(open + 1, close);
    assert.ok(declarations.includes('min-height: 0'), `${panel} must be able to shrink inside the product window`);
    assert.ok(declarations.includes('overflow-y: auto'), `${panel} must provide vertical scrolling`);
  }
});
