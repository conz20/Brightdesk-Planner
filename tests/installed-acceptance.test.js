'use strict';

// The installed acceptance check (scripts/verify-installed-acceptance.js) is only as good as its stand-in internet
// and its own helpers. These checks prove the stand-in keeps what each request carried, that customer words are
// found in it, and that the Planner-specific helpers the check relies on do what they say.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const { standInInternet } = require('../scripts/verify-offline-work.js');
const { findWords, cutLastWrite, firstPlannerPlan, projectXml, dayAfter } = require('../scripts/verify-installed-acceptance.js');
const reader = require('../src/planner-project-file.js');
const service = require('../src/planner-service.js');

function send(port, ...parts) {
  return new Promise(resolve => {
    const socket = net.connect(port, '127.0.0.1', async () => {
      for (const part of parts) {
        socket.write(part);
        await new Promise(done => setTimeout(done, 100));
      }
    });
    socket.on('data', () => {});
    socket.on('error', () => {});
    socket.on('close', resolve);
    setTimeout(() => socket.destroy(), 1500);
  });
}

test('customer words in an address, a header or the start of a secure connection are found', async () => {
  const internet = await standInInternet();
  try {
    const marker = 'BDPtestmarker';
    await send(internet.port, `GET http://example.invalid/search?q=${encodeURIComponent(`Task ${marker} alpha`)} HTTP/1.1\r\nHost: example.invalid\r\n\r\n`);
    await send(internet.port, `POST http://example.invalid/ HTTP/1.1\r\nX-Plan: ${marker}\r\n\r\n`);
    internet.connected = true;
    // A secure connection begins with a greeting that names the server; a leaking product could hide words there.
    await send(internet.port, 'CONNECT telemetry.invalid:443 HTTP/1.1\r\n\r\n', Buffer.concat([Buffer.from([0x16, 0x03, 0x01]), Buffer.from(`${marker}.telemetry.invalid`)]));
    await send(internet.port, 'CONNECT github.com:443 HTTP/1.1\r\n\r\n', Buffer.from([0x16, 0x03, 0x01, 0x00, 0x05]));

    assert.deepEqual(internet.asked, ['http://example.invalid/search?q=Task%20BDPtestmarker%20alpha', 'http://example.invalid/', 'telemetry.invalid:443', 'github.com:443']);
    const found = findWords(internet.carried, [marker, `Task ${marker} alpha`]);
    assert.deepEqual(
      [...new Set(found.map(item => item.target))],
      ['http://example.invalid/search?q=Task%20BDPtestmarker%20alpha', 'http://example.invalid/', 'telemetry.invalid:443']
    );
    assert.equal(found.some(item => item.target === 'github.com:443'), false);
  } finally {
    internet.close();
  }
});

test('a request without customer words passes', () => {
  assert.deepEqual(findWords([{ target: 'github.com:443', bytes: Buffer.from('CONNECT github.com:443 HTTP/1.1\r\n\r\n') }], ['BDPtestmarker', '/tmp/brightdesk-accept-BDPtestmarker']), []);
});

test('the interrupted write cuts the record that holds the last change, and only from there on', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-cut-'));
  try {
    const log = path.join(folder, '000003.log');
    // Chromium keeps local storage values with a one-byte prefix, so the words sit inside the record as they are.
    fs.writeFileSync(log, Buffer.concat([Buffer.from('older record: first change\n'), Buffer.from('last record: Last change BDPx1 and more after it')]));
    const cut = cutLastWrite(folder, 'Last change BDPx1');
    assert.equal(cut.file, log);
    const left = fs.readFileSync(log, 'latin1');
    assert.equal(left.includes('first change'), true);
    assert.equal(left.includes('Last change BDPx1'), false);
    assert.equal(cut.removed > 0, true);
    assert.throws(() => cutLastWrite(folder, 'words that were never written'), /not found/);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('the plan saved in the first Planner format still works with the current Planner service', () => {
  const plan = firstPlannerPlan('BDPx2', '2027-01-04');
  assert.deepEqual(Object.keys(plan.tasks[0]).sort(), ['assignedTo', 'bucketId', 'createdAt', 'description', 'dueDate', 'id', 'labels', 'priority', 'progress', 'title', 'updatedAt']);
  const changed = service.updateTask(plan, plan.tasks[0].id, { startDate: '2027-01-02', progress: 'in-progress' }, { today: '2027-01-02' });
  assert.equal(changed.tasks[0].startDate, '2027-01-02');
  assert.equal(changed.tasks[0].progress, 'in-progress');
  assert.equal(changed.tasks[0].title, plan.tasks[0].title);
});

test('the made-up Microsoft Project file opens as a plan with its tasks, priority and link', () => {
  const { plan, leftOut } = reader.toPlan(reader.read(Buffer.from(projectXml('BDPx3', '2027-01-04'))));
  assert.equal(leftOut, 0);
  assert.deepEqual(
    plan.tasks.map(task => [task.title, task.priority, task.dueDate]),
    [
      ['Imported first BDPx3', 'high', '2027-01-04'],
      ['Imported second BDPx3', 'normal', '2027-01-05']
    ]
  );
  assert.deepEqual(plan.tasks[1].waits, [plan.tasks[0].id]);
  assert.equal(dayAfter('2027-12-31', 1), '2028-01-01');
});
// The check sends these helpers to the program's main process as text, so they must work on their own there.
// What they make belongs to that other context, so it is compared as plain values.
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const {
  answerSaveWindows,
  restoreSaveWindows,
} = require("../scripts/verify-installed-acceptance.js");

const plain = (value) => JSON.parse(JSON.stringify(value));
function inFreshMainProcess() {
  const defaultSession = new EventEmitter();
  const electron = { session: { defaultSession } };
  const context = vm.createContext({});
  const run = (helper, value) =>
    vm.runInContext(`(${helper})`, context)(electron, value);
  return {
    defaultSession,
    run,
    asked: () =>
      plain(
        vm.runInContext("globalThis.brightdeskTestDownloads.asked", context),
      ),
  };
}
// A download as Electron gives it to 'will-download': it asks for the Save window unless its place is set first.
function download(name, type = "text/csv") {
  const item = new EventEmitter();
  item.getFilename = () => name;
  item.getMimeType = () => type;
  item.setSavePath = (file) => {
    item.savePath = file;
  };
  item.cancel = () => {
    item.cancelled = true;
    item.emit("done", {}, "cancelled");
  };
  return item;
}

test("a download is given the chosen file instead of the Save window, and how it ended is noted", () => {
  const main = inFreshMainProcess();
  assert.equal(main.run(answerSaveWindows, { save: ["/work/Plan.csv"] }), true);
  const item = download("Plan BDP1.csv");
  main.defaultSession.emit("will-download", {}, item);
  assert.equal(item.savePath, "/work/Plan.csv");
  assert.deepEqual(main.asked(), [
    {
      suggested: "Plan BDP1.csv",
      type: "text/csv",
      answered: "/work/Plan.csv",
      state: "progressing",
    },
  ]);
  item.emit("done", {}, "completed");
  assert.equal(main.asked()[0].state, "completed");
});

test("a download nobody expected is cancelled, and a failed one is noted as failed", () => {
  const main = inFreshMainProcess();
  main.run(answerSaveWindows, { save: ["/work/first.csv"] });
  const first = download("first.csv");
  const unexpected = download("picture.png", "image/png");
  main.defaultSession.emit("will-download", {}, first);
  main.defaultSession.emit("will-download", {}, unexpected);
  first.emit("done", {}, "interrupted");
  assert.equal(unexpected.cancelled, true);
  assert.equal(unexpected.savePath, undefined);
  assert.deepEqual(
    main.asked().map((item) => [item.suggested, item.answered, item.state]),
    [
      ["first.csv", "/work/first.csv", "interrupted"],
      ["picture.png", null, "cancelled"],
    ],
  );
});

test("answering again starts a new list with one listener, and downloads get their own Save window back afterwards", () => {
  const main = inFreshMainProcess();
  main.run(answerSaveWindows, { save: ["/work/one.csv"] });
  main.run(answerSaveWindows, { save: ["/work/two.csv"] });
  assert.equal(main.defaultSession.listenerCount("will-download"), 1);
  assert.deepEqual(main.asked(), []);
  const item = download("Plan.csv");
  main.defaultSession.emit("will-download", {}, item);
  assert.equal(item.savePath, "/work/two.csv");
  assert.equal(main.run(restoreSaveWindows), true);
  assert.equal(main.defaultSession.listenerCount("will-download"), 0);
  assert.equal(main.run(restoreSaveWindows), false);
});

test("putting the Save window back without having answered it changes nothing", () => {
  const main = inFreshMainProcess();
  assert.equal(main.run(restoreSaveWindows), false);
  assert.equal(main.defaultSession.listenerCount("will-download"), 0);
});

// File > Export > PDF document asks for the Save window with dialog.showSaveDialog in the main process.
const {
  answerSaveDialogs,
  restoreSaveDialogs,
} = require("../scripts/verify-installed-acceptance.js");

function freshDialogProcess() {
  const own = async () => ({ canceled: true, filePath: "own" });
  const electron = { dialog: { showSaveDialog: own } };
  const context = vm.createContext({});
  const run = (helper, value) =>
    vm.runInContext(`(${helper})`, context)(electron, value);
  return {
    own,
    electron,
    run,
    asked: () =>
      plain(vm.runInContext("globalThis.brightdeskTestDialogs.asked", context)),
  };
}

test("the PDF Save window is answered with the chosen file, and what it offered is noted", async () => {
  const main = freshDialogProcess();
  assert.equal(main.run(answerSaveDialogs, { save: ["/work/Plan.pdf"] }), true);
  const window = {};
  const answer = await main.electron.dialog.showSaveDialog(window, {
    defaultPath: "Plan BDP1.pdf",
    filters: [{ name: "PDF document", extensions: ["pdf"] }],
  });
  assert.deepEqual(plain(answer), { canceled: false, filePath: "/work/Plan.pdf" });
  assert.deepEqual(main.asked(), [
    { defaultPath: "Plan BDP1.pdf", extensions: ["pdf"], answered: "/work/Plan.pdf" },
  ]);
});

test("a Save window nobody expected is cancelled, and Planner gets its own Save window back afterwards", async () => {
  const main = freshDialogProcess();
  main.run(answerSaveDialogs, { save: [] });
  const answer = await main.electron.dialog.showSaveDialog({ defaultPath: "x.pdf" });
  assert.equal(answer.canceled, true);
  assert.equal(main.asked()[0].answered, null);
  main.run(answerSaveDialogs, { save: ["/work/again.pdf"] });
  assert.equal(main.asked().length, 0);
  assert.equal(main.run(restoreSaveDialogs), true);
  assert.equal(main.electron.dialog.showSaveDialog, main.own);
});

test("putting the PDF Save window back without having answered it changes nothing", () => {
  const main = freshDialogProcess();
  assert.equal(main.run(restoreSaveDialogs), false);
  assert.equal(main.electron.dialog.showSaveDialog, main.own);
});
