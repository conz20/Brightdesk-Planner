'use strict';

// The calendar shows the seven days in the chosen language. "Sun" once became the sun in the sky, and the other six stayed in English.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = path.join(__dirname, '..', 'src');
const folder = path.join(source, 'window-words');
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const files = fs.readdirSync(folder).filter(name => name.endsWith('.json'));
const read = name => JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));

test('the calendar still uses these seven headings', () => {
  const view = fs.readFileSync(path.join(source, 'planner-views.js'), 'utf8');
  assert.ok(view.includes(`[${DAYS.map(day => `'${day}'`).join(', ')}]`));
});

test('every language has its own seven days', () => {
  for (const name of files) {
    const words = read(name);
    const shown = DAYS.map(day => words[day]);
    assert.ok(shown.every(Boolean), `${name} lacks ${DAYS.filter(day => !words[day])}`);
    assert.equal(new Set(shown).size, 7, `${name} uses one word for two days: ${shown}`);
    if (name.startsWith('en-')) assert.deepEqual(shown, DAYS, name);
    else assert.ok(shown.filter((day, at) => day === DAYS[at]).length < 2, `${name} is still in English: ${shown}`);
  }
});

test('Sunday is the day, not the sun in the sky', () => {
  const sunday = { 'de-DE': 'So', 'fr-FR': 'dim.', 'es-ES': 'dom', 'ja-JP': '日', 'ko-KR': '일', 'hi-IN': 'रवि', 'vi-VN': 'CN', 'zh-CN': '周日' };
  for (const [code, day] of Object.entries(sunday)) assert.equal(read(`${code}.json`).Sun, day, code);
});
