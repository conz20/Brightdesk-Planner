'use strict';

// The month above the calendar is written in the chosen language, not in the language of the computer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = path.join(__dirname, '..', 'src');
const folder = path.join(source, 'window-words');
const files = fs.readdirSync(folder).filter(name => name.endsWith('.json'));
// Borrowed words that some languages write exactly as English does.
const BORROWED = ['Backlog', 'Burndown', 'Portfolios', 'Sprint'];
const WORDS = [
  "Month before",
  "Next month",
  "Go back to before this",
  "Add comment",
  "Attach files",
  "Unscheduled tasks",
  "Every task has a date.",
  "Without a date",
  "No date",
  "New subtask",
  "Add a subtask",
  "Subtasks",
  "Delete this task?",
  "No tasks yet",
  "Delete this task? Its subtasks are kept.",
  "Choose none",
  "Write a comment",
  "No matching tasks",
  "Nobody",
  "Unassigned",
  "Late",
  "Task details",
  "Save task",
  "Workload",
  "Waits for",
  "Sprint",
  "Backlog",
  "New sprint",
  "Add sprint",
  "Holidays",
  "Add a holiday",
  "Too much",
  "Portfolios",
  "Critical path",
  "Every weekday",
  "New goal",
  "Add goal",
  "Tasks",
  "Repeats",
  "Every week",
  "Every month",
  "Find a shortcut",
  "Open a tab",
  "Everywhere",
  "Open a file",
  "Search for a command",
  "Show or hide the ribbon",
  "Move to the next part of the window",
  "Move to the previous part of the window",
  "Save as, or export",
  "Close the window",
  "Start or stop dictation",
  "Dictation could not start.",
  "Not saved",
  "Task",
  "Open the details of this task",
  "Mark as done or not done",
  "Next task",
  "Previous task",
  "Chosen tasks",
  "View and find",
  "New checklist item",
  "Change…",
  "History",
  "Add the first goal",
  "Name of the goal",
  "Reached by",
  "Members",
  "Even pace",
  "Burndown",
  "Counted in",
  "New task in the backlog",
  "Effort (hours)",
  "Nobody yet",
  "Weeks before",
  "Later weeks",
  "Wait for a task",
  "When it is completed, the next one is made by itself.",
  "Part of",
  "Name the labels…",
  "Fields of this plan…",
  "Add an item"
];

test('the month title follows the chosen language, on every computer', () => {
  const { title, MONTHS } = require('../src/month-title.js');
  assert.equal(title(2027, 1, 'en-AU'), 'January 2027');
  assert.equal(title(2027, 1, 'de-DE'), 'Januar 2027');
  assert.equal(title(2027, 1, 'ja-JP'), '2027年1月');
  // Arabic and Persian would otherwise show another calendar than the days below the title.
  for (const code of ['ar-SA', 'fa-IR', 'th-TH']) assert.match(title(2027, 1, code), /2027/, code);
  const codes = files.map(name => name.slice(0, -5)).filter(code => !code.startsWith('en-'));
  for (const code of codes) {
    for (let month = 1; month <= 12; month++) {
      const english = title(2027, month, 'en-AU');
      // April, August, September and November are written the same in some languages.
      if (month === 1) assert.notEqual(title(2027, month, code), english, code);
      assert.match(title(2027, month, code), /2027/, `${code} ${month}`);
    }
  }
  // The desktop window has no month names for these, so they are kept here.
  assert.deepEqual(Object.keys(MONTHS).sort(), ['ha-NG', 'ig-NG', 'km-KH', 'my-MM', 'ne-NP', 'pa-IN', 'si-LK', 'yo-NG', 'zu-ZA']);
  for (const [code, months] of Object.entries(MONTHS)) assert.equal(new Set(months).size, 12, code);
});

test('the calendars use this title', () => {
  for (const name of ['planner-views.js', 'planner-print.js']) {
    const code = fs.readFileSync(path.join(source, name), 'utf8');
    assert.match(code, /monthTitle\.title\(year, number\)/, name);
  }
  const page = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
  assert.ok(page.indexOf('month-title.js') > 0 && page.indexOf('month-title.js') < page.indexOf('planner-views.js'));
});

test('the calendar is drawn with this title', () => {
  const views = require('../src/planner-views.js');
  const make = (tag, more = {}, children = []) => ({
    tag, ...more, children, dataset: {}, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, after() {}
  });
  const before = globalThis.document;
  globalThis.CSSStyleSheet = class { replaceSync() {} };
  try {
    for (const [lang, title] of [['de-DE', 'Januar 2027'], ['yo-NG', 'Oṣù Ṣẹ́rẹ́ 2027']]) {
      globalThis.document = { documentElement: { lang }, adoptedStyleSheets: [] };
      const drawn = views.drawSchedule({ tasks: [], month: '2027-01', today: '2027-01-01', make });
      const texts = [];
      (function walk(part) { if (part?.tag === 'h3') texts.push(part.text); (part?.children || []).forEach(walk); })(drawn);
      assert.ok(texts.includes(title), `${lang}: ${texts}`);
    }
  } finally {
    delete globalThis.CSSStyleSheet;
    if (before === undefined) delete globalThis.document;
    else globalThis.document = before;
  }
});

test('the everyday words of this window are shown in every language', () => {
  for (const name of files) {
    const words = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
    for (const english of WORDS) {
      assert.ok(words[english], `${name}: no word for ${english}`);
      if (name.startsWith('en-')) assert.equal(words[english], english, name);
      else if (!BORROWED.includes(english)) assert.notEqual(words[english], english, `${name}: still English: ${english}`);
    }
  }
});
