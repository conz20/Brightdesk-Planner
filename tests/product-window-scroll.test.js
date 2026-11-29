'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const shellCss = fs.readFileSync(path.join(__dirname, '..', 'src', 'product-window.css'), 'utf8');
const scrollPanels = [
  'todo-content',
  'forms-main',
  'planner-main',
  'database-main',
  'workspace-main'
];

test('long product work areas remain vertically reachable inside the product window', () => {
  const normalizedCss = shellCss.replace(/\\s+/g, ' ').trim();
  const selectorGroup = scrollPanels
    .map(panel => `html.is-product-window .${panel}`)
    .join(', ');
  const ruleStart = normalizedCss.indexOf(`${selectorGroup} {`);
  assert.ok(ruleStart >= 0, 'the product-window shell must define one scroll rule for all long work areas');

  const declarationsStart = ruleStart + selectorGroup.length + 2;
  const declarationsEnd = normalizedCss.indexOf('}', declarationsStart);
  assert.ok(declarationsEnd > declarationsStart, 'the shared long-content scroll rule must be closed');
  const declarations = normalizedCss.slice(declarationsStart, declarationsEnd);

  assert.match(declarations, /min-height:\\s*0/i, 'long-content panels must be able to shrink within the window');
  assert.match(declarations, /overflow-y:\\s*auto/i, 'long-content panels must provide vertical scrolling');
});
