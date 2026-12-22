'use strict';

// The shared toolbar calls a button's action with the button itself (frame-window.js: action(button)), not with a
// click event. Plan tools reads the button to place its menu under it, so it must use what it is given.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');

test('the shared toolbar gives a button action the button itself', () => {
  assert.match(read('frame/frame-window.js'), /addEventListener\('click', \(\) => action\(button\)\)/);
});

test('Plan tools opens its menu under the button it is given', () => {
  const source = read('planner-window.js');
  assert.match(source, /bar\(toolbar, 'goal', 'Plan tools', button => openTools\(button\)/);
  assert.doesNotMatch(source, /event\.currentTarget/, 'a toolbar action gets the button, not an event');
});
