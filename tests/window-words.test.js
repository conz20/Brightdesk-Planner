'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { BUILTIN_LANGUAGES, PLANNER_TRANSLATION_KEYS, validateWindowWords } = require('../src/language-service');

const src = path.join(__dirname, '..', 'src');
// Windows checkouts can end lines with \r\n; the checks below look for \n.
const read = (...parts) => fs.readFileSync(path.join(src, ...parts), 'utf8').replace(/\r\n/g, '\n');
const wordsOf = code => validateWindowWords(JSON.parse(read('window-words', `${code}.json`)));
const translated = BUILTIN_LANGUAGES.filter(language => language.code !== 'en-AU');
const blanks = text => [...text.matchAll(/\{\w+\}/g)].map(match => match[0]).sort();

function translatorFor(code) {
  const window = {};
  vm.runInNewContext(read('window-words.js'), { window, document: {}, WeakMap, Set });
  return window.BrightdeskWindowWords.makeTranslator(wordsOf(code));
}

test('every language has every word of the window, with the same blanks', () => {
  const expected = Object.keys(wordsOf('fr-FR')).sort();
  assert.ok(expected.length > 200);
  for (const { code } of translated) {
    const words = wordsOf(code);
    assert.deepEqual(Object.keys(words).sort(), expected, code);
    for (const [english, shown] of Object.entries(words)) assert.deepEqual(blanks(shown), blanks(english), `${code}: ${english}`);
  }
  assert.deepEqual(fs.readdirSync(path.join(src, 'window-words')).sort(), translated.map(language => language.file).sort());
});

test('the newer languages have every word of the language page', () => {
  for (const { code, file } of translated) {
    const { translations, direction } = JSON.parse(read('languages', file));
    // Planner shows the English word, translated by the window, for the two the first languages lack.
    if (!['fr-FR', 'de-DE', 'es-ES'].includes(code)) assert.deepEqual(PLANNER_TRANSLATION_KEYS.filter(key => !translations[key]?.trim()), [], code);
    assert.equal(direction, ['ar-SA', 'ur-PK', 'fa-IR', 'he-IL'].includes(code) ? 'rtl' : 'ltr');
  }
});

test('numbers and shortcuts are kept when a word is translated', () => {
  const say = translatorFor('de-DE');
  assert.equal(say('Add task'), 'Aufgabe hinzufügen');
  assert.equal(say('Mark as completed: Book the place'), 'Als erledigt markieren: Book the place');
  assert.equal(say('New plan (Ctrl+Shift+N)'), 'Neuer Plan (Ctrl+Shift+N)');
});

test('messages are translated, and names in them stay as they were written', () => {
  const say = translatorFor('de-DE');
  assert.equal(say('5 tasks changed'), '5 Aufgaben geändert');
  assert.equal(say('1 task opened from Garden.mpp'), '1 Aufgabe aus Garden.mpp geöffnet');
  assert.equal(say('12 tasks opened from Move house.xml. 2 links of a kind that plans do not have were left out'), '12 Aufgaben aus Move house.xml geöffnet. 2 Verknüpfungen einer Art, die Pläne nicht haben, wurden weggelassen');
  assert.equal(say('Choose some tasks in Grid first'), 'Wählen Sie zuerst Aufgaben im Raster aus');
  assert.equal(say('Nothing to undo'), 'Nichts rückgängig zu machen');
  assert.equal(say('Brightdesk 0.2.0 is available. Download the update when you are ready.'), 'Brightdesk 0.2.0 ist verfügbar. Laden Sie das Update herunter, wann es Ihnen passt.');
});

test('the computer’s own small windows ask in the chosen language', () => {
  const asked = [];
  const window = { confirm: message => { asked.push(message); return true; } };
  const document = { querySelectorAll: () => [], body: {} };
  class MutationObserver { observe() {} disconnect() {} }
  vm.runInNewContext(read('window-words.js'), { window, document, WeakMap, Set, MutationObserver });
  const question = 'Delete the goal Launch? Its tasks stay.';
  assert.equal(window.confirm(question), true);
  window.BrightdeskWindowWords.setWords(wordsOf('ja-JP'));
  window.confirm(question);
  window.BrightdeskWindowWords.setWords({});
  window.confirm(question);
  assert.deepEqual(asked, [question, '目標 Launch を削除しますか？ タスクは残ります。', question]);
});

test('words that are not from the window stay as they are', () => {
  const say = translatorFor('de-DE');
  for (const own of ['Holiday plans', 'Table of the week', 'constructor', 'toString']) assert.equal(say(own), own);
});

test('tasks, buckets and plan names are never translated, except in the toolbar', () => {
  assert.match(read('window-words.js'), /if \(ownWords\.has\(node\.data\.trim\(\)\) && !parent\.closest\('#ribbon-tabs, #toolbar'\)\) return;/);
  assert.match(read('app.js'), /english\[key\]\]\)\), wordsInPlanner\);/);
  assert.match(read('frame', 'frame-window.js'), /if \(own\) item\.dataset\.ownWords = '';/);
});

test('every typed word of a plan and its tasks is counted as somebody\'s own', () => {
  const source = read('app.js');
  const body = source.slice(source.indexOf('function wordsInPlanner() {'), source.indexOf('\n}\n', source.indexOf('function wordsInPlanner() {')) + 3);
  const plans = [{ id: 'p1', title: 'Goals', description: 'Grid', progress: 'not-started',
    buckets: [{ id: 'b1', name: 'Schedule' }],
    tasks: [{ id: 't1', bucketId: 'b1', title: 'Event', assignee: 'Milestone', labels: ['Waits', 'Sprints'], priority: 'high' }] }];
  const window = { BrightdeskPlannerUI: { plans: () => plans } };
  const found = vm.runInNewContext(`${body}; wordsInPlanner()`, { window, Set });
  for (const word of ['Goals', 'Grid', 'Schedule', 'Event', 'Milestone', 'Waits', 'Sprints']) assert.ok(found.has(word), word);
  for (const word of ['p1', 'b1', 't1', 'not-started', 'high']) assert.ok(!found.has(word), word);
});

test('shortcuts do not depend on the language that is shown', () => {
  assert.match(read('frame', 'shortcuts.js'), /const captionOf = button => englishOf\(/);
});

test('a button that the window translated keeps its own English name', () => {
  const window = {};
  const listeners = {};
  const text = { nodeType: 3, data: 'Data', parentElement: null };
  const button = { nodeType: 1, tagName: 'BUTTON', closest: () => null, matches: () => false, hasAttribute: () => false, getAttribute: () => null, get textContent() { return text.data; } };
  text.parentElement = button;
  const walker = () => { const nodes = [text]; return { nextNode() { this.currentNode = nodes.shift(); return Boolean(this.currentNode); } }; };
  const document = { body: {}, createTreeWalker: walker, querySelectorAll: selector => (selector === '#ribbon-tabs' ? [button] : []) };
  class MutationObserver { observe() { listeners.on = true; } disconnect() {} }
  vm.runInNewContext(read('window-words.js'), { window, document, MutationObserver, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 }, NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4 } });
  // 'Data' is the Italian word for Date, and also the English name of this tab.
  window.BrightdeskWindowWords.setWords({ ...wordsOf('it-IT'), Data: 'Dati' }, { Data: 'Date' });
  assert.equal(text.data, 'Dati');
  assert.equal(window.BrightdeskWindowWords.nameOf(button), 'Data');
});


test('the words of the Home page and its start-up setting are translated', () => {
  const say = translatorFor('de-DE');
  assert.equal(say('Start from nothing'), 'Bei null anfangen');
  assert.equal(say('Start up'), 'Start');
  assert.equal(say('Show the Home page when Brightdesk Planner starts'), 'Beim Start von Brightdesk Planner die Startseite zeigen');
});

test('every tip written in the Planner window has a word in every language', () => {
  assert.equal(translatorFor('de-DE')('Give this task a date'), 'Dieser Aufgabe ein Datum geben');
  // Ready-made content and stored names are not window words.
  const otherFiles = new Set([]);
  const notWords = new Set([]);
  const tips = new Set();
  for (const file of fs.readdirSync(src).filter(name => /^planner-/.test(name) && name.endsWith('.js') && !otherFiles.has(name))) {
    for (const match of read(file).matchAll(/\b(?:hint|title|tip):\s*'((?:[^'\\]|\\.)+)'/g)) {
      const text = match[1].replace(/\\'/g, "'").replace(/ \((?:Ctrl|Alt|Shift|F\d)[^)]*\)$/, '');
      if (/[a-z]/.test(text) && !notWords.has(text)) tips.add(text);
    }
  }
  assert.ok(tips.size > 10, `only ${tips.size} tips found`);
  for (const { code } of translated) {
    const words = wordsOf(code);
    assert.deepEqual([...tips].filter(tip => !Object.hasOwn(words, tip)), [], code);
  }
});

test('the start page and every template are shown in every language', () => {
  const { items } = require('../src/planner-templates.js');
  const shown = ['Start new', 'Start from nothing', 'Templates', 'More templates', 'Search for templates', 'What is inside', 'Create'];
  for (const item of items) shown.push(item.name, item.group, item.about, ...(item.inside || []));
  assert.ok(items.length > 5, `only ${items.length} templates`);
  for (const language of translated) {
    const words = wordsOf(language.code);
    for (const english of shown) if (english) assert.ok(words[english], `${language.code}: no word for ${english}`);
  }
  assert.equal(translatorFor('de-DE')('Fundraiser'), 'Spendenaktion');
});

test('menus, panels and short template lines found by the deeper German check are shown in every language', () => {
  const shown = ["Save this plan as CSV…"];
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/planner-templates.js'), 'utf8');
  for (const m of source.matchAll(/\babout:\s*'((?:[^'\\]|\\.)*)'/g)) shown.push(m[1].replace(/\\'/g, "'"));
  assert.ok(shown.length > 5, `only ${shown.length} lines found`);
  for (const language of translated) {
    const words = wordsOf(language.code);
    for (const english of shown) assert.ok(words[english], `${language.code}: no word for ${english}`);
  }
});
