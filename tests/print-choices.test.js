// What can be printed, and what then lands on the paper. The Print page itself is tested in Brightdesk-Printing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { create, calendar } = require('../src/planner-print.js');

const make = (tag, { text, ...more } = {}, children = []) => ({ tag, text, style: {}, children, ...more });
const cells = [];
const printTable = (headings, rows) => ({ tag: 'table', headings, rows, style: {}, querySelectorAll: () => cells });
const ids = printing => printing.scopes().map(scope => scope.id);
const texts = parts => parts.filter(part => part.text).map(part => part.text);

test('every choice has a word in every language', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/planner-print.js'), 'utf8');
  const shown = [...source.matchAll(/\b(?:caption|note): '((?:[^'\\]|\\.)+)'/g)].map(match => match[1]);
  assert.ok(shown.length >= 3);
  const folder = path.join(__dirname, '../src/window-words');
  for (const file of fs.readdirSync(folder)) {
    const words = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    for (const english of shown) assert.ok(words[english], `${file}: ${english}`);
  }
});

const plan = {
  title: 'Move',
  tasks: [
    { id: '1', title: 'Pack', dueDate: '2026-12-24', progress: 'completed', description: 'Boxes first' },
    { id: '2', title: 'Drive', dueDate: '2027-01-02', progress: 'not-started' },
    { id: '3', title: 'Rest', dueDate: '', progress: 'not-started' }
  ]
};
const start = (ticked = [], open = plan) =>
  create({
    make,
    printTable,
    current: () => open,
    chosen: () => new Set(ticked),
    headings: () => ['Task', 'Due', 'Labels'],
    rows: (_, tasks) => tasks.map(task => [task.title, task.dueDate, '']),
    progress: { completed: 'Completed', 'not-started': 'Not started' },
    month: () => '2026-12'
  });

test('chosen tasks are only offered while something is ticked', () => {
  assert.deepEqual(ids(start()), ['all', 'short', 'calendar', 'details']);
  assert.deepEqual(ids(start(['1'])), ['all', 'short', 'chosen', 'calendar', 'details']);
  assert.deepEqual(ids(start([], null)), []);
});

test('empty columns are left out, and dates stay on one line', () => {
  const [, table] = start().printed();
  assert.deepEqual(table.headings, ['Task', 'Due']);
  assert.deepEqual(table.rows[0], ['Pack', '2026\u201112\u201124']);
  const some = start(['2']);
  some.choose('chosen');
  assert.deepEqual(
    some.printed()[1].rows.map(row => row[0]),
    ['Drive']
  );
});

test('a month begins on Monday, and holds every day with its tasks', () => {
  const weeks = calendar(plan.tasks, '2026-12');
  assert.deepEqual(weeks[0], ['', '1', '2', '3', '4', '5', '6']);
  assert.equal(weeks[3][3], '24\n☑ Pack');
  assert.equal(weeks.flat().filter(Boolean).length, 31);
  assert.equal(calendar([], '2027-02').length, 4);
});

test('the calendar names the tasks that are not on it', () => {
  const printing = start();
  printing.choose('calendar');
  assert.match(printing.printed().at(-1).text, /Drive, Rest$/);
});

test('details give the description and only the fields that are filled in', () => {
  const printing = start(['1']);
  printing.choose('details');
  const parts = printing.printed();
  assert.deepEqual(texts(parts), ['Move', 'Pack', 'Boxes first']);
  assert.deepEqual(parts.at(-1).rows, [['Due', '2026-12-24']]);
});
