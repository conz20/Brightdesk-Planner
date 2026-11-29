'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const repository = 'Planner';
const preview = 'planner';
const readme = fs.readFileSync(require('node:path').join(__dirname, '..', 'README.md'), 'utf8');
const legacyOwner = ['connor', 'molloy12'].join('');

test('product README uses canonical Brightdesk repository links', () => {
  assert.ok(!readme.includes(legacyOwner), 'README must not retain a stale GitHub account reference');
  assert.ok(readme.includes('github.com/conz20/Brightdesk-suite'), 'README must link to the canonical Suite repository');
  assert.ok(readme.includes('raw.githubusercontent.com/conz20/Brightdesk-' + repository + '/main/assets/previews/' + preview + '.svg'),
    'README must use the canonical product preview location');
});
