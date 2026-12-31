'use strict';

// Runs the offline acceptance cases of the Brightdesk offline-first test matrix against the INSTALLED Brightdesk
// Planner, the program a customer gets from the installer. The internet is replaced by a stand-in that refuses every
// request (or, once "connected", lets a secure connection begin and then hangs up) and keeps the first bytes of
// each one, so the check can prove which places were asked for and that no customer words went with them.
//
// Cases (see docs/architecture/OFFLINE_FIRST_TEST_EXECUTION_MATRIX.md in Brightdesk-suite):
//   OF-003 a plan with buckets and tasks, dates, priorities and progress; board, grid, schedule, timeline and
//          charts; priority and progress filters and search; dictation with the bundled speech model
//   OF-004 a Microsoft Project file opened through the product's own file field, searched, and the plan made
//          into CSV locally; the plan exported through Plan tools > Export and the system's Save window, and the
//          CSV file read back from disk; the plan saved as a PDF through File > Export and the system's Save window
//   OF-005 the last change cut half way through its write in the local storage journal, and a language file cut
//          half way through its write: the last complete state opens, and a new save works and lasts
//   OF-007 the update check and an optional font download fail cleanly while work carries on and saves
//   OF-008 after reconnecting, the optional action works again and nothing is repeated by itself
//   OF-010 unique marker words in plans, file names and folders never appear in any request
//   OF-011 bundled fonts and language packs work offline; a language that is not provided only affects itself
//   OF-012 a plan saved in the shape of the first Planner opens, shows and is saved again offline
//
// usage: node scripts/verify-installed-acceptance.js <path to the installed program> [--report=<file>] [--label=<text>]

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { UPDATE_HOSTS, FONT_HOST, Page, until, pause, standInInternet, freePort, start, cutPower, leaveHome } = require('./verify-offline-work.js');
const { mpp } = require('./make-mpp.js');

const KEY = 'brightdesk-planner-v1';

// Answers the system's Save window inside the program's main process, as a person would, with the files this check
// chose. Planner's Export hands the CSV to the window as a download, and a download asks for the Save window unless
// its place is already set, so setting the place answers the window. It runs there through Node's inspector
// (--inspect), so nothing in Brightdesk Planner is changed for the test. Each chosen file answers one download, in
// order; any other download is cancelled. Every download is noted with how it ended, so the check sees what Planner
// really wrote.
function answerSaveWindows(electron, chosen) {
  const downloads = electron.session.defaultSession;
  const store = (globalThis.brightdeskTestDownloads ||= {});
  if (store.listener) downloads.off('will-download', store.listener);
  store.asked = [];
  const queue = [...(chosen?.save || [])];
  store.listener = (event, item) => {
    const file = queue.shift() || null;
    const note = { suggested: String(item.getFilename()), type: String(item.getMimeType()), answered: file, state: 'progressing' };
    store.asked.push(note);
    if (!file) {
      note.state = 'cancelled';
      item.cancel();
      return;
    }
    item.setSavePath(file);
    item.once('done', (done, state) => {
      note.state = state;
    });
  };
  downloads.on('will-download', store.listener);
  return true;
}

// Gives downloads back their own Save window.
function restoreSaveWindows(electron) {
  const store = globalThis.brightdeskTestDownloads;
  if (!store?.listener) return false;
  electron.session.defaultSession.off('will-download', store.listener);
  store.listener = null;
  return true;
}

// Answers the system's Save window that Planner opens itself (File > Export > PDF document asks for it with
// dialog.showSaveDialog in the main process), inside that process and with the files this check chose. Each chosen file
// answers one window, in order; any other window is cancelled. Every window asked for is noted, so the check sees what
// Planner really asked. Nothing in Brightdesk Planner is changed for the test.
function answerSaveDialogs(electron, chosen) {
  const { dialog } = electron;
  const store = (globalThis.brightdeskTestDialogs ||= { own: dialog.showSaveDialog });
  store.asked = [];
  const queue = [...(chosen?.save || [])];
  dialog.showSaveDialog = async (...given) => {
    const options = (given.length > 1 ? given[given.length - 1] : given[0]) || {};
    const file = queue.shift() || null;
    store.asked.push({
      defaultPath: String(options.defaultPath || ''),
      extensions: (options.filters || []).flatMap(filter => filter.extensions || []),
      answered: file
    });
    return file ? { canceled: false, filePath: file } : { canceled: true, filePath: '' };
  };
  return true;
}

// Gives Planner its own Save window back.
function restoreSaveDialogs(electron) {
  const store = globalThis.brightdeskTestDialogs;
  if (!store) return false;
  electron.dialog.showSaveDialog = store.own;
  return true;
}

const inMain = action => `value => (${action})(process.mainModule.require('electron'), value)`;

// Looks for any of the words in what the stand-in internet received, in the spellings a request could carry them.
function findWords(carried, words) {
  const found = [];
  for (const { target, bytes } of carried) {
    const texts = [bytes.toString('latin1'), bytes.toString('utf8'), bytes.toString('utf16le')];
    for (const word of words) {
      const spellings = [word, encodeURIComponent(word), word.replace(/ /g, '+')];
      if (texts.some(text => spellings.some(spelling => text.includes(spelling)))) found.push({ target, word });
    }
  }
  return found;
}

// Planner keeps its plans in Chromium's local storage, a LevelDB store whose changes are appended to a journal
// (the ".log" file). A write stopped half way leaves the last record of that journal incomplete. This cuts the
// journal in the middle of the record that holds the words, as such a stop would, and drops what came after it.
// Chromium keeps a value either as Latin-1 or as UTF-16, so both spellings are looked for.
function cutLastWrite(folder, words) {
  const found = [];
  for (const name of fs.readdirSync(folder).filter(item => item.endsWith('.log'))) {
    const file = path.join(folder, name);
    const bytes = fs.readFileSync(file);
    for (const spelling of [Buffer.from(words, 'latin1'), Buffer.from(words, 'utf16le')]) {
      const at = bytes.lastIndexOf(spelling);
      if (at >= 0) found.push({ file, at: at + Math.floor(spelling.length / 2), size: bytes.length, changed: fs.statSync(file).mtimeMs });
    }
  }
  // The journal written last, and in it the last place the words were written.
  const last = found.sort((a, b) => a.changed - b.changed || a.at - b.at).at(-1);
  if (!last) throw new Error(`The words of the last change were not found in the local storage journal in ${folder}.`);
  fs.truncateSync(last.file, last.at);
  return { file: last.file, removed: last.size - last.at, kept: last.at };
}

// A plan in exactly the shape the first Brightdesk Planner (commit f9b22d7) saved: no start dates, checklists,
// files, comments, labels of its own, fields, calendars or sprints yet.
function firstPlannerPlan(marker, due) {
  const now = '2026-11-01T09:00:00.000Z';
  const bucket = { id: `bucket-${marker}`, name: `Earlier bucket ${marker}`, order: 0 };
  const task = (id, title, priority, progress, dueDate) => ({ id, title, bucketId: bucket.id, priority, progress, dueDate, description: `Earlier notes ${marker}`, assignedTo: '', labels: [], createdAt: now, updatedAt: now });
  return {
    id: `plan-${marker}`,
    title: `Earlier plan ${marker}`,
    description: '',
    buckets: [bucket],
    tasks: [task(`task-a-${marker}`, `Earlier task ${marker}`, 'high', 'in-progress', due), task(`task-b-${marker}`, `Earlier second ${marker}`, 'low', 'not-started', '')],
    createdAt: now,
    updatedAt: now
  };
}

const dayAfter = (day, days) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// A small Microsoft Project XML file, as Project saves it: two tasks, the second waiting for the first.
function projectXml(marker, first) {
  const task = (uid, name, priority, from, to, more = '') =>
    `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><OutlineLevel>1</OutlineLevel><Priority>${priority}</Priority><Start>${from}T08:00:00</Start><Finish>${to}T17:00:00</Finish><PercentComplete>0</PercentComplete>${more}</Task>`;
  const second = dayAfter(first, 1);
  return `<?xml version="1.0" encoding="UTF-8"?><Project xmlns="http://schemas.microsoft.com/project"><Name>Imported ${marker}.xml</Name><Title>Imported project ${marker}</Title><Tasks>${task(0, `Imported project ${marker}`, 500, first, second)}${task(1, `Imported first ${marker}`, 700, first, first)}${task(2, `Imported second ${marker}`, 500, second, second, '<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type></PredecessorLink>')}</Tasks></Project>`;
}

class Cases {
  constructor() {
    this.results = [];
  }

  record(id, result, observed) {
    this.results.push({ id, result, observed });
    console.log(`${id}: ${result} - ${observed}`);
  }

  async check(id, what, steps) {
    try {
      const observed = await steps();
      // A known product gap is recorded as one, without stopping the rest; it is never counted as a pass.
      if (observed?.gap) this.record(id, 'Gap', observed.gap);
      else if (observed?.notRun) this.record(id, 'Not run', observed.notRun);
      else this.record(id, 'Pass', observed || what);
    } catch (error) {
      this.record(id, 'Fail', `${what}: ${error.message}`);
    }
  }

  failed() {
    return this.results.filter(item => item.result === 'Fail');
  }
}

// Accepts the Terms when the program asks for them (Linux packages do on first launch) and opens the Planner window.
async function openProduct(program, profile, internet) {
  const port = await freePort();
  const mainPort = await freePort();
  const child = start(program, profile, port, internet.port, [`--inspect=127.0.0.1:${mainPort}`]);
  const first = await Page.open(port, /(terms|index)\.html/i);
  // The window is found by its address before its page has loaded, so its own address is waited for.
  const where = await until('the first window to load', async () => {
    const href = await first.run("() => document.readyState !== 'loading' && location.href");
    return href && href !== 'about:blank' && href;
  });
  if (/terms\.html/i.test(where)) {
    await until('the Terms', () =>
      first.run(`() => {
      const agree = document.querySelector('#agree');
      if (!agree) return false;
      agree.checked = true;
      agree.dispatchEvent(new Event('change', { bubbles: true }));
      const accept = document.querySelector('#accept');
      if (accept.disabled) return false;
      setTimeout(() => accept.click(), 50);
      return true;
    }`)
    );
  }
  first.close();
  const page = await Page.open(port, /index\.html/i);
  page.mainPort = mainPort;
  await until('Brightdesk Planner to finish opening', () => page.run("() => document.readyState === 'complete' && !!window.BrightdeskPlannerUI && window.BrightdeskFrame?.isStarted() && !!document.getElementById('planner-board')"), 60);
  await pause(1500);
  await leaveHome(page);
  // Events (a file window opening, say) are kept for the steps that wait for them.
  page.events = [];
  const answer = page.socket.onmessage;
  page.socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method) page.events.push(message);
    answer(event);
  };
  return { child, page };
}

const plans = page => page.run(`key => JSON.parse(localStorage.getItem(key) || '[]')`, KEY);
const kept = page => page.run(`key => localStorage.getItem(key) || ''`, KEY);
const planNamed = async (page, title) => (await plans(page)).find(plan => plan.title === title);
const today = page => page.run("() => new Date().toLocaleDateString('en-CA')");

// Presses a command of the bar at the top of the Planner window by its caption.
const pressTool = (page, caption) =>
  until(`the command ${caption}`, () =>
    page.run(
      `caption => {
      const button = [...document.querySelectorAll('button.bd-tool')].find(item => item.querySelector('.bd-caption')?.textContent === caption && item.getClientRects().length && !item.disabled);
      if (!button) return false;
      button.click();
      return true;
    }`,
      caption
    ),
    15
  );

// Sets a field of the task form as a person picking from it would.
const choose = (page, id, value) =>
  page.run(
    `(id, value) => {
    const field = document.getElementById(id);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    return field.value === value;
  }`,
    id,
    value
  );

// Opens the task pane with the Add task button at the top of the named bucket's column.
const addTaskIn = (page, bucket) =>
  until(`the Add task button of ${bucket}`, () =>
    page.run(
      `bucket => {
      const column = [...document.querySelectorAll('.planner-column')].find(item => item.querySelector('header b')?.textContent === bucket);
      const add = column?.querySelector('.planner-add');
      if (!add) return false;
      add.click();
      return !document.getElementById('planner-new-task').closest('[hidden]');
    }`,
      bucket
    )
  );

async function fillTask(page, task) {
  await page.type('#planner-task-title', task.title);
  for (const [id, value] of [
    ['planner-task-priority', task.priority],
    ['planner-task-progress', task.progress],
    ['planner-task-start', task.startDate || ''],
    ['planner-task-due', task.dueDate || ''],
    ['planner-task-assignee', task.assignedTo || '']
  ])
    if (!(await choose(page, id, value))) throw new Error(`The task form did not take ${value} for ${id}.`);
  await page.click('#planner-new-task button[type="submit"]');
}

// Opens a task's details by clicking its card on the board, as a person does.
const openCard = (page, title) =>
  until(`the card of ${title}`, () =>
    page.run(
      `title => {
      const card = [...document.querySelectorAll('.planner-task-card')].find(item => item.querySelector('b')?.textContent === title);
      if (!card) return false;
      card.querySelector('small').click();
      return document.getElementById('planner-task-title').value === title;
    }`,
      title
    )
  );

const showView = (page, view) =>
  until(`the ${view} view`, () =>
    page.run(
      `view => {
      const button = document.querySelector('[data-planner-view="' + view + '"]');
      if (!button) return false;
      button.click();
      return button.getAttribute('aria-pressed') === 'true';
    }`,
      view
    )
  );

const cardsShown = page => page.run("() => [...document.querySelectorAll('#planner-board .planner-task-card b')].map(item => item.textContent)");

async function setFilter(page, id, value) {
  await choose(page, id, value);
  await pause(300);
  return cardsShown(page);
}

async function search(page, words) {
  await page.run(`words => {
    const box = document.getElementById('planner-search');
    box.value = words;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }`, words);
  await pause(500);
  return cardsShown(page);
}

// Opens a plan from the list of plans at the side.
const openPlan = (page, title) =>
  until(`the plan ${title} in the list`, () =>
    page.run(
      `title => {
      const item = [...document.querySelectorAll('#planner-sidebar-items .planner-side-item')].find(button => button.textContent === title);
      if (!item) return false;
      item.click();
      return document.getElementById('planner-title').textContent === title;
    }`,
      title
    )
  );

// One second of a quiet tone, made here, so dictation has real sound to work on without a microphone.
const DICTATE = `async () => {
  const sound = new Float32Array(16000);
  for (let i = 0; i < sound.length; i += 1) sound[i] = 0.05 * Math.sin((2 * Math.PI * 220 * i) / 16000);
  await window.brightdesk.startSpeech();
  try {
    const words = await window.brightdesk.recogniseSpeech(sound);
    return { started: true, answered: typeof words === 'string', words };
  } finally {
    await window.brightdesk.stopSpeech();
  }
}`;

async function main() {
  const program = process.argv[2] && path.resolve(process.argv[2]);
  if (!program || !fs.existsSync(program)) throw new Error('Give the path of the installed program.');
  const reportFile = process.argv.find(item => item.startsWith('--report='))?.slice('--report='.length);
  const label = process.argv.find(item => item.startsWith('--label='))?.slice('--label='.length) || 'installed program';

  const M = `BDP${crypto.randomBytes(5).toString('hex')}`;
  // Every place customer words appear: plans, buckets, tasks, a file name, and the folders on this computer.
  const words = {
    plan: `Plan ${M}`,
    bucket: `Bucket ${M}`,
    first: `First task ${M}`,
    second: `Second task ${M}`,
    third: `Third task ${M}`,
    person: `Person ${M}`,
    renamed: `Renamed ${M}-last`,
    afterRecovery: `After recovery ${M}`,
    typedWhileFailing: `Typed while offline ${M}`
  };
  const work = fs.mkdtempSync(path.join(os.tmpdir(), `brightdesk-accept-${M}-`));
  const profile = path.join(work, 'customer');
  const earlierProfile = path.join(work, 'earlier-customer');
  const projectFile = path.join(work, `project ${M}.xml`);

  const cases = new Cases();
  const internet = await standInInternet();
  let child;
  let page;
  let fontAskedAt = Infinity;
  let languageCopy = null;
  const report = { product: 'Brightdesk Planner', label, program, platform: `${os.type()} ${os.release()} ${os.version?.() || ''} (${process.platform} ${process.arch})`, commit: process.env.GITHUB_SHA || null, startedAt: new Date().toISOString() };
  try {
    // ---------- First launch: offline from the start ----------
    ({ child, page } = await openProduct(program, profile, internet));
    const day = await today(page);
    fs.writeFileSync(projectFile, projectXml(M, day));
    const tasks = [
      { title: words.first, bucket: 'To do', priority: 'high', progress: 'in-progress', startDate: day, dueDate: day, assignedTo: words.person },
      { title: words.second, bucket: words.bucket, priority: 'low', progress: 'not-started', startDate: day, dueDate: dayAfter(day, 7) },
      { title: words.third, bucket: words.bucket, priority: 'normal', progress: 'not-started', startDate: '', dueDate: dayAfter(day, 2) }
    ];

    await cases.check('OF-003', 'Make a plan with buckets and tasks, set dates, priorities and progress, use every view, filter and search', async () => {
      // A plan, through the New plan window of the command bar.
      await pressTool(page, 'New plan');
      await page.type('.planner-new-dialog input[type="text"]', words.plan);
      await page.click('Create');
      await until('the new plan', async () => (await planNamed(page, words.plan)) && (await page.run("() => document.getElementById('planner-title').textContent")) === words.plan);
      // A second bucket on the board.
      await pressTool(page, 'Add bucket');
      await page.type('input[aria-label="Name of the new bucket"]', words.bucket);
      await page.click('Add');
      await until('the new bucket', async () => (await planNamed(page, words.plan))?.buckets.some(bucket => bucket.name === words.bucket));
      // Three tasks, each through its column's Add task button and the task pane.
      for (const task of tasks) {
        await addTaskIn(page, task.bucket);
        await fillTask(page, task);
        await until(`the task ${task.title} on the board`, async () => (await cardsShown(page)).includes(task.title));
      }
      // Editing: the third task gets high priority through its details, the second goes in progress from its card.
      await openCard(page, words.third);
      await choose(page, 'planner-task-priority', 'high');
      await page.click('#planner-new-task button[type="submit"]');
      await until('the third task to be high priority', async () => (await planNamed(page, words.plan)).tasks.find(task => task.title === words.third)?.priority === 'high');
      await page.run(`title => {
        const card = [...document.querySelectorAll('.planner-task-card')].find(item => item.querySelector('b')?.textContent === title);
        const progress = card.querySelector('select[aria-label="Task progress"]');
        progress.value = 'in-progress';
        progress.dispatchEvent(new Event('change', { bubbles: true }));
      }`, words.second);
      await until('the second task to be in progress', async () => (await planNamed(page, words.plan)).tasks.find(task => task.title === words.second)?.progress === 'in-progress');
      // Progress: the first task is ticked as completed with its round check button.
      await page.run(`title => {
        const card = [...document.querySelectorAll('.planner-task-card')].find(item => item.querySelector('b')?.textContent === title);
        card.querySelector('.planner-check').click();
      }`, words.first);
      await until('the first task to be completed', async () => (await planNamed(page, words.plan)).tasks.find(task => task.title === words.first)?.progress === 'completed');

      const plan = await planNamed(page, words.plan);
      const byTitle = Object.fromEntries(plan.tasks.map(task => [task.title, task]));
      const other = plan.buckets.find(bucket => bucket.name === words.bucket).id;
      const expected = [
        [words.first, 'high', 'completed', day, day, plan.buckets.find(bucket => bucket.name === 'To do').id],
        [words.second, 'low', 'in-progress', day, dayAfter(day, 7), other],
        [words.third, 'high', 'not-started', '', dayAfter(day, 2), other]
      ];
      for (const [title, priority, progress, startDate, dueDate, bucketId] of expected) {
        const task = byTitle[title];
        const got = [task?.priority, task?.progress, task?.startDate || '', task?.dueDate, task?.bucketId];
        if (JSON.stringify(got) !== JSON.stringify([priority, progress, startDate, dueDate, bucketId])) throw new Error(`${title} was kept as ${JSON.stringify(got)}`);
      }
      if (byTitle[words.first].assignedTo !== words.person) throw new Error('The person the first task is assigned to was not kept.');

      // Filters and search on the board.
      const high = await setFilter(page, 'planner-priority-filter', 'high');
      await setFilter(page, 'planner-priority-filter', '');
      const done = await setFilter(page, 'planner-progress-filter', 'completed');
      await setFilter(page, 'planner-progress-filter', '');
      const found = await search(page, `Second task ${M}`);
      await search(page, '');
      if (high.sort().join('|') !== [words.first, words.third].sort().join('|')) throw new Error(`The high priority filter showed ${JSON.stringify(high)}`);
      if (done.join('|') !== words.first) throw new Error(`The completed filter showed ${JSON.stringify(done)}`);
      if (found.join('|') !== words.second) throw new Error(`Search showed ${JSON.stringify(found)}`);

      // Every view draws the plan from the same local data.
      await showView(page, 'grid');
      const rows = await page.run("() => [...document.querySelectorAll('.planner-grid tbody tr')].map(row => row.cells[0].textContent)");
      await showView(page, 'schedule');
      const schedule = await page.run("() => document.querySelector('.planner-schedule')?.innerText || ''");
      await showView(page, 'timeline');
      const lines = await page.run("() => document.querySelectorAll('.planner-line').length");
      await showView(page, 'charts');
      const charts = await page.run("() => document.querySelector('.planner-charts')?.innerText || ''");
      await showView(page, 'board');
      if (tasks.some(task => !rows.some(row => row.includes(task.title)))) throw new Error(`The grid showed ${JSON.stringify(rows)}`);
      // The first task is due today, so it is in this month's schedule.
      if (!schedule.includes(words.first)) throw new Error('The schedule did not show the task that is due today.');
      if (lines < 3) throw new Error(`The timeline drew ${lines} bars for 3 dated tasks.`);
      if (!charts.includes(words.bucket)) throw new Error('The charts did not count the tasks of the new bucket.');
      await until('the plan to be kept on this computer', async () => {
        const text = await kept(page);
        return tasks.every(task => text.includes(task.title));
      }, 15);
      return `plan "${words.plan}" made with a second bucket and 3 tasks (dates, priorities, a person); priority and progress changed through the task pane, the card's progress list and its check button; the high priority filter showed 2, the completed filter 1 and search 1 task; the grid listed ${rows.length} rows, the schedule showed the task due today, the timeline drew ${lines} bars and the charts counted the buckets`;
    });

    await cases.check('OF-003/OF-011 dictation', 'Dictation with the bundled speech model and no internet', async () => {
      const asked = internet.asked.length;
      const heard = await page.run(DICTATE);
      if (!heard.started || !heard.answered) throw new Error(JSON.stringify(heard));
      if (internet.asked.length !== asked) throw new Error(`Dictation asked the internet for: ${JSON.stringify(internet.asked.slice(asked))}`);
      return `the bundled speech model started, processed one second of generated sound and stopped without any network request; it produced ${heard.words ? `the words ${JSON.stringify(heard.words)}` : 'no words'} from synthetic sound (expected) - speech recognition itself was not verified. A real microphone was not used: the test computers have none.`;
    });

    await cases.check('OF-004', 'Open a Microsoft Project file through the product\u2019s own file field, search it, and make the plan into CSV locally', async () => {
      await page.send('Page.enable');
      await page.send('Page.setInterceptFileChooserDialog', { enabled: true });
      const seen = page.events.length;
      // Plan tools, then "Open a Microsoft Project file…", as on the command bar.
      await pressTool(page, 'Plan tools');
      await page.click('Open a Microsoft Project file\u2026');
      const chooser = await until('the file window to open', () => page.events.slice(seen).find(event => event.method === 'Page.fileChooserOpened'), 15);
      await page.send('DOM.setFileInputFiles', { files: [projectFile], backendNodeId: chooser.params.backendNodeId });
      await page.send('Page.setInterceptFileChooserDialog', { enabled: false });
      const title = `Imported project ${M}`;
      const imported = await until('the opened Project file', () => planNamed(page, title), 20);
      const second = imported.tasks.find(task => task.title === `Imported second ${M}`);
      const first = imported.tasks.find(task => task.title === `Imported first ${M}`);
      if (!first || !second || first.priority !== 'high' || !(second.waits || []).includes(first.id)) throw new Error(`The opened plan was ${JSON.stringify(imported).slice(0, 400)}`);
      const found = await search(page, `Imported second ${M}`);
      await search(page, '');
      if (found.join('|') !== `Imported second ${M}`) throw new Error(`Search showed ${JSON.stringify(found)}`);

      // Export: the CSV made in the window is read here; "OF-004 export file" writes it through the Save window.
      await openPlan(page, words.plan);
      await page.run(`() => {
        window.__acceptance = { blobs: [], downloads: [], make: URL.createObjectURL, click: HTMLAnchorElement.prototype.click };
        const make = URL.createObjectURL.bind(URL);
        URL.createObjectURL = blob => { window.__acceptance.blobs.push(blob); return make(blob); };
        const click = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          if (this.download) { window.__acceptance.downloads.push(this.download); return; }
          return click.call(this);
        };
      }`);
      let csv;
      try {
        await pressTool(page, 'Export');
        csv = await until('the CSV', () => page.run('async () => window.__acceptance.downloads.length && { name: window.__acceptance.downloads[0], text: await window.__acceptance.blobs.at(-1).text() }'), 10);
      } finally {
        // The window gets its own downloads back, so the next case uses the real Export.
        await page.run('() => { URL.createObjectURL = window.__acceptance.make; HTMLAnchorElement.prototype.click = window.__acceptance.click; }');
      }
      const lines = csv.text.replace(/^\ufeff/, '').split('\r\n');
      if (!lines[0].startsWith('Task,Bucket,Progress,Priority') || tasks.some(task => !lines.some(line => line.startsWith(task.title)))) throw new Error(`The CSV was ${csv.text.slice(0, 300)}`);
      if (!lines.some(line => line.startsWith(words.first) && line.includes('Completed') && line.includes('high'))) throw new Error('The CSV lost the progress or priority of the first task.');
      return `the Project file became the plan "${title}" with ${imported.tasks.length} tasks, its high priority and its link kept, and search found it; Export made "${csv.name}" with ${lines.length - 1} task rows, read back here from the window.`;
    });

    await cases.check('OF-004 Project .mpp file', 'Open a Microsoft Project .mpp file through the product\u2019s own file field', async () => {
      // A real .mpp file, written here: Hull with Planks and Paint, then the milestone Launch; Paint waits for Planks.
      const title = `Boat ${M}`;
      const file = path.join(work, `${title}.mpp`);
      fs.writeFileSync(file, mpp({ title }));
      const asked = internet.asked.length;
      await page.send('Page.enable');
      await page.send('Page.setInterceptFileChooserDialog', { enabled: true });
      const seen = page.events.length;
      try {
        await pressTool(page, 'Plan tools');
        await page.click('Open a Microsoft Project file\u2026');
        const chooser = await until('the file window to open', () => page.events.slice(seen).find(event => event.method === 'Page.fileChooserOpened'), 15);
        await page.send('DOM.setFileInputFiles', { files: [file], backendNodeId: chooser.params.backendNodeId });
      } finally {
        await page.send('Page.setInterceptFileChooserDialog', { enabled: false });
      }
      const opened = await until('the opened .mpp plan', () => planNamed(page, title), 20);
      const get = name => opened.tasks.find(task => task.title === name);
      const [hull, planks, paint, launch] = ['Hull', 'Planks', 'Paint', 'Launch'].map(get);
      if (!hull || !planks || !paint || !launch) throw new Error(`The opened plan was ${JSON.stringify(opened).slice(0, 400)}`);
      if (planks.progress !== 'completed' || planks.priority !== 'high' || planks.assignedTo !== 'Ann, Ben') throw new Error(`Planks was ${JSON.stringify(planks)}`);
      if (!(paint.waits || []).includes(planks.id) || planks.parent !== hull.id || !launch.milestone) throw new Error(`The links were ${JSON.stringify({ paint, planks, launch })}`);
      if (internet.asked.length !== asked) throw new Error(`Opening the file asked the internet for: ${JSON.stringify(internet.asked.slice(asked))}`);
      return `in the installed program, Plan tools > Open a Microsoft Project file\u2026 opened "${path.basename(file)}", a real .mpp file made here, as the plan "${title}" with ${opened.tasks.length} tasks; Planks kept its done state, high priority and both people and sits under Hull, Paint still waits for Planks, Launch is a milestone, and nothing was asked of the internet.`;
    });

    await cases.check('OF-004 export file', 'Export the plan as a CSV file through Plan tools > Export and the system\u2019s Save window, and read the file back from disk', async () => {
      let main;
      try {
        main = await Page.open(page.mainPort, /./, 'node');
      } catch (error) {
        return { notRun: `The program's main process could not be reached with --inspect (${error.message}), so the system's Save window could not be answered.` };
      }
      const folder = path.join(work, `Exported ${M}`);
      fs.mkdirSync(folder, { recursive: true });
      const file = path.join(folder, `Plan ${M}.csv`);
      try {
        await main.run(inMain(answerSaveWindows), { save: [file] });
        await openPlan(page, words.plan);
        await pressTool(page, 'Export');
        const asked = await until("the system's Save window and the file", async () => {
          const list = await main.run('() => globalThis.brightdeskTestDownloads.asked');
          return list.length && list.every(item => item.state !== 'progressing') && list;
        }, 30);
        if (asked.length !== 1 || asked[0].state !== 'completed') throw new Error(`Planner's Save window was asked for ${JSON.stringify(asked)}`);
        if (!/\.csv$/i.test(asked[0].suggested)) throw new Error(`The Save window suggested "${asked[0].suggested}", not a CSV file.`);
        const text = fs.readFileSync(file, 'utf8');
        const lines = text.replace(/^\ufeff/, '').split('\r\n');
        if (!lines[0].startsWith('Task,Bucket,Progress,Priority') || tasks.some(task => !lines.some(line => line.startsWith(task.title)))) throw new Error(`The CSV file was ${text.slice(0, 300)}`);
        if (!lines.some(line => line.startsWith(words.first) && line.includes('Completed') && line.includes('high'))) throw new Error('The CSV file lost the progress or priority of the first task.');
        return `in the installed program, Plan tools > Export opened the system's Save window for "${asked[0].suggested}" (${asked[0].type || 'no type given'}); the test answered it with "${path.basename(file)}" in a folder of its own, and Planner wrote a CSV file of ${Buffer.byteLength(text)} bytes with the heading row and ${lines.length - 1} task rows, read back here from disk with the first task's progress and priority. The window was answered inside the program's main process, reached with --inspect, because an unattended test cannot click it.`;
      } finally {
        await main.run(inMain(restoreSaveWindows)).catch(() => {});
        main.close();
      }
    });

    await cases.check('OF-004 PDF file', 'Save the plan as a PDF through File > Export > PDF document and the system\u2019s Save window, and read the file back from disk', async () => {
      let main;
      try {
        main = await Page.open(page.mainPort, /./, 'node');
      } catch (error) {
        return { notRun: `The program's main process could not be reached with --inspect (${error.message}), so the system's Save window could not be answered.` };
      }
      const folder = path.join(work, `PDF ${M}`);
      fs.mkdirSync(folder, { recursive: true });
      const file = path.join(folder, `Plan ${M}.pdf`);
      const before = internet.asked.length;
      try {
        await main.run(inMain(answerSaveDialogs), { save: [file] });
        await openPlan(page, words.plan);
        await page.click('File');
        await until('the File Export page', () =>
          page.run(`() => {
            const rail = document.querySelector('.bd-file-area:not([hidden]) .bd-file-rail button[data-page="export"]');
            if (!rail) return false;
            rail.click();
            return rail.getAttribute('aria-current') === 'page';
          }`), 15);
        await until('the PDF document choice and its Save button', () =>
          page.run(`() => {
            const area = document.querySelector('.bd-file-area:not([hidden]) .bd-file-export');
            const choice = area && [...area.querySelectorAll('.bd-file-row')].find(item => item.querySelector('b')?.textContent === 'PDF document');
            if (!choice) return false;
            choice.click();
            const go = area.querySelector('.bd-print-go');
            if (!go || area.querySelector('h2')?.textContent !== 'PDF document') return false;
            go.click();
            return true;
          }`), 15);
        const bytes = await until('the saved PDF to be complete', () => {
          if (!fs.existsSync(file)) return false;
          const data = fs.readFileSync(file);
          return data.subarray(0, 5).toString('latin1') === '%PDF-' && data.subarray(-1024).toString('latin1').includes('%%EOF') && data;
        }, 30);
        const asked = await main.run('() => globalThis.brightdeskTestDialogs.asked');
        if (asked.length !== 1 || asked[0].answered !== file) throw new Error(`Planner's Save window was asked for ${JSON.stringify(asked)}`);
        if (!asked[0].extensions.includes('pdf') || !/\.pdf$/i.test(asked[0].defaultPath)) throw new Error(`The Save window offered ${JSON.stringify(asked[0])}, not a PDF file.`);
        const pages = (bytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
        if (pages < 1) throw new Error(`The PDF of ${bytes.length} bytes has no page.`);
        const left = fs.readdirSync(folder).filter(name => name !== path.basename(file));
        if (left.length) throw new Error(`Saving the PDF left other files beside it: ${left.join(', ')}`);
        if (internet.asked.length !== before) throw new Error(`Saving the PDF asked the internet for: ${JSON.stringify(internet.asked.slice(before))}`);
        return `in the installed program, File > Export > PDF document > Save opened the system's Save window (file types: ${asked[0].extensions.join(', ')}; suggested "${path.basename(asked[0].defaultPath)}"); the test answered it with "${path.basename(file)}" in a folder of its own, and Planner wrote a complete PDF of ${bytes.length} bytes with ${pages} page${pages === 1 ? '' : 's'}, read back here from disk, with no temporary file left beside it and nothing asked of the internet. The window was answered inside the program's main process, reached with --inspect, because an unattended test cannot click it.`;
      } finally {
        await main.run(inMain(restoreSaveDialogs)).catch(() => {});
        main.close();
      }
    });

    // A bundled language pack is installed now, for the interrupted-write case after the restart.
    const packs = await page.run('() => window.brightdesk.listLanguagePacks()');
    const packCode = (packs.available || []).map(pack => pack.code).find(code => !/^en/i.test(code));
    if (packCode) {
      const installed = await page.run('code => window.brightdesk.installLanguagePack(code)', packCode);
      const file = path.join(profile, 'language-packs', `${packCode}.json`);
      if (installed?.ok && fs.existsSync(file)) languageCopy = { code: packCode, file, bytes: fs.readFileSync(file) };
    }
    await pause(4000);
    page.close();
    await cutPower(child);

    // ---------- Second launch: offline, same customer ----------
    ({ child, page } = await openProduct(program, profile, internet));

    await cases.check('OF-002/OF-003 reopen', 'Everything is there after a sudden stop and a restart', async () => {
      const plan = await until('the earlier plan', () => planNamed(page, words.plan), 20);
      await openPlan(page, words.plan);
      const shown = await until('the tasks on the board', async () => {
        const cards = await cardsShown(page);
        return tasks.every(task => cards.includes(task.title)) && cards;
      }, 20);
      const states = plan.tasks.map(task => `${task.priority}/${task.progress}`).sort().join(', ');
      if (states !== 'high/completed, high/not-started, low/in-progress') throw new Error(`Priorities and progress after the restart: ${states}`);
      if (!plan.buckets.some(bucket => bucket.name === words.bucket)) throw new Error('The second bucket was lost.');
      const found = await search(page, `Third task ${M}`);
      await search(page, '');
      if (found.join('|') !== words.third) throw new Error(`Search after the restart showed ${JSON.stringify(found)}`);
      if (!(await planNamed(page, `Imported project ${M}`))) throw new Error('The opened Project plan was lost.');
      return `both plans, the second bucket, all ${shown.length} task cards with their dates, priorities (${states}) and the person were there after the sudden stop; search found a task`;
    });

    // ---------- Interruption at a real write boundary, made on purpose while Planner is closed ----------
    // The last change: the second task is renamed through its Edit button. Then the program is stopped.
    await openPlan(page, words.plan);
    await page.run(`title => {
      const card = [...document.querySelectorAll('.planner-task-card')].find(item => item.querySelector('b')?.textContent === title);
      [...card.querySelectorAll('button')].find(button => button.textContent === 'Edit').click();
    }`, words.second);
    await page.type('dialog input[aria-label="Task title"]', words.renamed);
    await page.click('OK');
    await until('the renamed task to be kept', async () => (await kept(page)).includes(words.renamed), 15);
    // storage-durability.js asks for the write every second; this leaves time for it to reach the journal.
    await pause(4000);
    page.close();
    await cutPower(child);
    const journal = cutLastWrite(path.join(profile, 'Local Storage', 'leveldb'), words.renamed);
    if (languageCopy) {
      // A language file stopped half way through its write, and the temporary copy a replacement leaves when stopped before its rename.
      fs.chmodSync(languageCopy.file, 0o644);
      fs.writeFileSync(languageCopy.file, languageCopy.bytes.subarray(0, Math.floor(languageCopy.bytes.length / 2)));
      fs.writeFileSync(`${languageCopy.file}.99999.tmp`, languageCopy.bytes.subarray(0, Math.floor(languageCopy.bytes.length / 3)));
    }

    // ---------- Third launch: offline, same customer ----------
    ({ child, page } = await openProduct(program, profile, internet));

    await cases.check('OF-005', 'A write stopped half way leaves the last complete plans; a new save works and lasts', async () => {
      const plan = await until('the plans to be read', () => planNamed(page, words.plan), 20);
      const titles = plan.tasks.map(task => task.title);
      if (titles.includes(words.renamed)) throw new Error('The change whose write was cut is shown as if it had been saved.');
      if (!tasks.every(task => titles.includes(task.title))) throw new Error(`The last complete plan lost tasks: ${JSON.stringify(titles)}`);
      if (!(await planNamed(page, `Imported project ${M}`))) throw new Error('The other plan was lost.');
      // A new save, through the product: a task is added.
      await openPlan(page, words.plan);
      await addTaskIn(page, 'To do');
      await fillTask(page, { title: words.afterRecovery, priority: 'normal', progress: 'not-started' });
      await until('the new task to be kept', async () => (await kept(page)).includes(words.afterRecovery), 15);
      let language = 'no language pack other than English is bundled, so the language file was not cut';
      if (languageCopy) {
        const listed = await page.run('() => window.brightdesk.listLanguagePacks()');
        if (!listed.installed.some(pack => pack.code === languageCopy.code)) throw new Error(`The language pack ${languageCopy.code} was not offered after its file was cut.`);
        if (!fs.readFileSync(languageCopy.file).equals(languageCopy.bytes)) throw new Error(`The cut language file ${languageCopy.code} was not put back.`);
        language = `the language file ${languageCopy.code}, cut half way, was put back whole from the copy inside the program and its pack was offered (the leftover temporary file is never read)`;
      }
      return `the local storage journal was cut ${journal.removed} bytes from its end, inside the record of the last change (as a write stopped part way leaves it); Planner opened, the change in that record was dropped and every earlier plan, bucket and task was there; a new task was then saved. ${language[0].toUpperCase()}${language.slice(1)}. Chromium writes that journal itself, so the cut was made while Planner was closed rather than by stopping a write from inside.`;
    });

    await cases.check('OF-011', 'Bundled fonts and language packs work offline; a language that is not provided only affects itself', async () => {
      const fonts = await page.run(`async () => {
        const library = await window.brightdeskFonts.call('getLibrary');
        const families = library.value?.families || [];
        const bundled = families.filter(item => item.distribution === 'bundled' && item.status === 'ready');
        const first = bundled.find(item => item.files?.length);
        const face = first && (await window.brightdeskFonts.call('loadFace', first.id, first.files[0].face.id));
        const bytes = face?.value?.byteLength ?? face?.value?.length ?? 0;
        return { bundled: bundled.length, family: first?.family, bytes, error: library.error?.message || face?.error?.message };
      }`);
      if (!fonts.bundled || !fonts.bytes) throw new Error(`Bundled fonts: ${JSON.stringify(fonts)}`);
      const languages = await page.run(`async taken => {
        const packs = await window.brightdesk.listLanguagePacks();
        const codes = (packs.available || []).map(pack => pack.code).filter(item => !/^en/i.test(item));
        const code = codes.find(item => item !== taken) || codes[0];
        const installed = code ? await window.brightdesk.installLanguagePack(code) : null;
        const proofing = code ? await window.brightdesk.setProofingLanguage(code) : null;
        let missing;
        try { await window.brightdesk.installLanguagePack('zz-ZZ'); missing = 'accepted'; } catch (error) { missing = error.message; }
        return { offered: (packs.available || []).length, code, installed, proofing, missing };
      }`, languageCopy?.code || '');
      if (!languages.installed?.ok) throw new Error(`Language pack: ${JSON.stringify(languages)}`);
      if (languages.missing === 'accepted') throw new Error('A language that is not provided was accepted.');
      // The plan font menu offers the bundled families, and choosing one is kept with the plan.
      const family = await page.run("() => [...document.getElementById('planner-font-family').options].map(option => option.value).find(Boolean)");
      if (family) {
        await choose(page, 'planner-font-family', family);
        await until('the plan font to be kept', async () => (await planNamed(page, words.plan))?.fontFamily === family, 10);
      }
      if (!(await kept(page)).includes(words.afterRecovery)) throw new Error('The plans changed.');
      return `${fonts.bundled} bundled font families, ${fonts.family} read (${fonts.bytes} bytes)${family ? `; the plan font "${family}" was chosen and kept` : ''}; language pack ${languages.code} of ${languages.offered} installed and chosen for proofing (${JSON.stringify(languages.proofing)}); a language that is not provided gave only its own message ("${languages.missing.slice(0, 120)}")`;
    });

    await cases.check('OF-011 spelling', 'A wrong word in a text box gets corrections offline', async () => {
      const set = await page.run("() => window.brightdesk.setProofingLanguage('en-AU')");
      await page.run(`() => {
        const box = document.createElement('textarea');
        box.id = 'spelling-box';
        box.style.cssText = 'position:fixed;left:200px;top:300px;width:600px;height:60px;z-index:2147483647;font:30px sans-serif;padding:0;border:0';
        (document.querySelector('dialog[open]') || document.body).append(box);
      }`);
      let choices = [];
      // The checker of Windows starts with the first word, so type again until it answers.
      for (let i = 0; i < 12 && choices.length < 4; i += 1) {
        await page.run("() => { const box = document.getElementById('spelling-box'); document.querySelector('.bd-spelling-menu')?.hidePopover(); box.value = ''; box.focus(); }");
        for (const key of 'recieved here ') {
          await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key });
          await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key });
        }
        await new Promise(done => setTimeout(done, 1000));
        for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: 240, y: 318, button: 'right', clickCount: 1 });
        await new Promise(done => setTimeout(done, 500));
        choices = await page.run("() => [...document.querySelectorAll('.bd-spelling-menu button')].map(button => button.textContent)");
      }
      await page.run("() => { document.querySelector('.bd-spelling-menu')?.hidePopover(); document.getElementById('spelling-box').remove(); }");
      if (!choices.includes('received')) throw new Error(`Spelling: ${JSON.stringify({ set, choices })}`);
      return `"recieved" was found wrong and "received" was offered (${set.code || 'the checker of macOS'})`;
    });

    await cases.check('OF-007', 'The update check and a font download fail cleanly offline while work goes on and saves', async () => {
      fontAskedAt = Math.min(fontAskedAt, internet.asked.length);
      const outcome = await page.run(`async () => {
        const settle = promise => Promise.race([Promise.resolve(promise).then(value => ({ settled: true, value }), error => ({ settled: true, error: String(error?.message || error) })), new Promise(done => setTimeout(() => done({ settled: false }), 30000))]);
        const library = (await window.brightdeskFonts.call('getLibrary')).value;
        const wanted = library.families.find(item => item.status === 'download-required');
        const download = wanted ? settle(window.brightdeskFonts.call('download', wanted.id)) : Promise.resolve({ settled: true, value: 'none to download' });
        const update = settle(window.brightdesk.checkForUpdates());
        const [fontResult, updateResult] = await Promise.all([download, update]);
        const after = wanted && (await window.brightdeskFonts.call('getLibrary')).value.families.find(item => item.id === wanted.id);
        return { font: wanted?.family, fontId: wanted?.id, fontResult, statusAfter: after?.status, updateResult };
      }`);
      // Work goes on meanwhile: a task is added through the task pane while the requests are failing.
      await addTaskIn(page, 'To do');
      await fillTask(page, { title: words.typedWhileFailing, priority: 'normal', progress: 'not-started' });
      if (!outcome.fontResult.settled || !outcome.updateResult.settled) throw new Error(`An optional action did not finish: ${JSON.stringify(outcome)}`);
      if (outcome.fontId && (!outcome.fontResult.value?.error || outcome.statusAfter !== 'download-required')) throw new Error(`The font download claimed to work offline or left something behind: ${JSON.stringify(outcome)}`);
      await until('the task added meanwhile to be kept', async () => (await kept(page)).includes(words.typedWhileFailing), 15);
      report.fontTried = outcome.fontId;
      return `font "${outcome.font}" download ended with "${String(outcome.fontResult.value?.error?.message || '').slice(0, 120)}" and stayed not downloaded; update check answered ${JSON.stringify(outcome.updateResult.value || outcome.updateResult.error).slice(0, 200)} (automatic updates are not configured in this build, so no update address was contacted); a task added meanwhile was saved`;
    });

    await cases.check('OF-008', 'After reconnecting, without a restart, the optional action works again and nothing is repeated by itself', async () => {
      internet.connected = true;
      const before = internet.asked.length;
      await pause(10000);
      const unasked = internet.asked.slice(before).filter(target => !UPDATE_HOSTS.test(target));
      if (unasked.length) throw new Error(`Requests nobody asked for after reconnecting: ${JSON.stringify(unasked)}`);
      await page.run("() => window.brightdeskFonts.call('refreshCatalogue')");
      if (!internet.reached.includes(FONT_HOST)) throw new Error('Asking for new fonts did not reach the catalogue after reconnecting.');
      const text = await kept(page);
      if (![words.third, words.afterRecovery, words.typedWhileFailing].every(word => text.includes(word))) throw new Error('The plans changed after reconnecting.');
      return 'nothing was asked for in the 10 seconds after reconnecting (the failed font download was not repeated); asking for new fonts reached the catalogue again; the plans were unchanged';
    });
    internet.connected = false;
    await pause(3000);
    page.close();
    await cutPower(child);

    // ---------- Fourth launch: the save made after the recovery lasts another restart ----------
    ({ child, page } = await openProduct(program, profile, internet));
    await cases.check('OF-005 after recovery', 'The save made after the recovery is there after another sudden stop', async () => {
      const plan = await until('the plans', () => planNamed(page, words.plan), 20);
      const titles = plan.tasks.map(task => task.title);
      if (![words.afterRecovery, words.typedWhileFailing, ...tasks.map(task => task.title)].every(title => titles.includes(title))) throw new Error(`Tasks after the restart: ${JSON.stringify(titles)}`);
      return `all ${titles.length} tasks, including the ones saved after the recovery, were there`;
    });
    page.close();
    await cutPower(child);

    // ---------- Earlier storage format: a fresh customer whose plan is in the shape the first Planner saved ----------
    await cases.check('OF-012', 'A plan saved in the shape of the first Planner opens, shows and is saved again offline', async () => {
      ({ child, page } = await openProduct(program, earlierProfile, internet));
      const due = await today(page);
      const earlier = firstPlannerPlan(M, due);
      await page.run(`(key, plan) => localStorage.setItem(key, JSON.stringify([plan]))`, KEY, earlier);
      await pause(4000);
      page.close();
      await cutPower(child);
      ({ child, page } = await openProduct(program, earlierProfile, internet));
      await openPlan(page, earlier.title);
      const cards = await until('the earlier tasks on the board', async () => {
        const shown = await cardsShown(page);
        return earlier.tasks.every(task => shown.includes(task.title)) && shown;
      }, 20);
      await showView(page, 'schedule');
      const schedule = await page.run("() => document.querySelector('.planner-schedule')?.innerText || ''");
      await showView(page, 'board');
      if (!schedule.includes(earlier.tasks[0].title)) throw new Error('The earlier task due today was not in the schedule.');
      // A field the first Planner did not have: a start date, through the task pane.
      await openCard(page, earlier.tasks[0].title);
      await choose(page, 'planner-task-start', dayAfter(due, -1));
      await page.click('#planner-new-task button[type="submit"]');
      await until('the earlier plan to be saved with its new start date', async () => (await planNamed(page, earlier.title))?.tasks.find(task => task.id === earlier.tasks[0].id)?.startDate === dayAfter(due, -1), 15);
      await pause(4000);
      page.close();
      await cutPower(child);
      ({ child, page } = await openProduct(program, earlierProfile, internet));
      const again = await until('the earlier plan after another restart', () => planNamed(page, earlier.title), 20);
      const first = again.tasks.find(task => task.id === earlier.tasks[0].id);
      if (first?.startDate !== dayAfter(due, -1) || first.priority !== 'high' || first.progress !== 'in-progress' || first.description !== earlier.tasks[0].description) throw new Error(`After another restart: ${JSON.stringify(first)}`);
      page.close();
      await cutPower(child);
      return `the plan in the first Planner's shape showed ${cards.length} task cards and the schedule, took a start date (a field added later) and kept it with its priority, progress and notes through another restart. Planner has no separate migration step: the storage key has not changed and newer fields are added as they are used. No earlier Planner release exists, so a store written by a released older version was not tested.`;
    });
    page = null;
    child = null;

    // ---------- What went out ----------
    await cases.check('OF-010', 'No customer words, file names or folders were sent; only allowed places were asked for', async () => {
      const leaks = findWords(internet.carried, [M, profile, work]);
      if (leaks.length) throw new Error(`Customer words in requests: ${JSON.stringify(leaks)}`);
      const places = [...new Set(internet.asked)];
      const outside = places.filter(target => target !== FONT_HOST && !UPDATE_HOSTS.test(target));
      if (outside.length) throw new Error(`Places outside the allowlist: ${JSON.stringify(outside)}`);
      const earlyFont = internet.asked.slice(0, fontAskedAt).filter(target => target === FONT_HOST);
      if (earlyFont.length) throw new Error('The font catalogue was asked before the customer asked for a font.');
      return `${internet.carried.length} requests were inspected (start lines, headers and the start of each secure connection; the stand-in hangs up there, so nothing more could be sent); none carried the marker ${M}, the Project file name or the customer folders. Places asked for: ${places.join(', ') || 'none'}`;
    });

    report.notRun = [
      { id: 'OF-007 update check against a real feed', reason: 'Automatic updates are not configured in these builds (no release exists yet), so the update check answers without contacting anything.' },
      { id: 'OF-007 language-resource download', reason: 'Brightdesk Planner offers no online language-resource download; its language packs are bundled.' },
      { id: 'OF-012 interrupted migration', reason: 'Planner has no separate migration write to interrupt; newer fields are written by the next ordinary save.' },
      { id: 'Dictation with a real microphone and real speech', reason: 'The test computers have no microphone; only generated sound was used, so speech recognition itself was not verified.' }
    ];
  } catch (error) {
    const view = page ? await page.describe().catch(() => 'window gone') : 'no window';
    cases.record('run', 'Fail', `${error.message}\nWindow: ${view}\nProgram said: ${child?.said.slice(-1500)}`);
  } finally {
    page?.close();
    if (child) await cutPower(child);
    internet.close();
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }

  report.finishedAt = new Date().toISOString();
  report.cases = cases.results;
  report.addresses = [...new Set(internet.asked)];
  if (reportFile) {
    fs.mkdirSync(path.dirname(path.resolve(reportFile)), { recursive: true });
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
  }
  const failed = cases.failed();
  if (failed.length) throw new Error(`${failed.length} offline acceptance case(s) failed on ${label}: ${failed.map(item => item.id).join(', ')}`);
  const open = [...cases.results.filter(item => item.result !== 'Pass').map(item => `${item.id} (${item.result})`), ...(report.notRun || []).map(item => `${item.id} (Not run)`)];
  console.log(`No offline acceptance case failed on ${label} (${report.platform}).${open.length ? ` Not passed and recorded as such: ${open.join(', ')}.` : ''}`);
}

module.exports = { findWords, cutLastWrite, firstPlannerPlan, projectXml, dayAfter, openProduct, answerSaveWindows, restoreSaveWindows, answerSaveDialogs, restoreSaveDialogs };

if (require.main === module)
  main().then(
    () => process.exit(0),
    error => {
      console.error(error.message);
      process.exit(1);
    }
  );
