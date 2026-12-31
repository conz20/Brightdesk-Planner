'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const reader = require('../src/planner-project-file.js');
const work = require('../src/planner-work.js');

const { container, mpp } = require('../scripts/make-mpp.js');

test('an .mpp file becomes a plan', () => {
  const { plan, leftOut } = reader.toPlan(reader.read(mpp()), {
    now: '2026-12-20T10:00:00.000Z'
  });
  const get = title => plan.tasks.find(task => task.title === title);
  assert.equal(plan.title, 'Boat');
  assert.deepEqual(
    plan.tasks.map(task => task.title),
    ['Hull', 'Planks', 'Paint', 'Launch']
  );
  assert.deepEqual(
    plan.buckets.map(bucket => bucket.name),
    ['Hull', 'Tasks']
  );
  assert.deepEqual([get('Planks').parent, get('Paint').parent, get('Launch').parent], [get('Hull').id, get('Hull').id, undefined]);
  const { startDate, dueDate, progress, priority, effort, assignedTo, description, doneAt } = get('Planks');
  assert.deepEqual(
    [startDate, dueDate, progress, priority, effort, assignedTo, doneAt],
    ['2027-03-01', '2027-03-02', 'completed', 'high', 16, 'Ann, Ben', '2027-03-02']
  );
  assert.equal(description, 'Café first\nthen €5');
  assert.deepEqual([get('Hull').startDate, get('Hull').dueDate, get('Hull').progress], ['2027-03-01', '2027-03-05', 'in-progress']);
  assert.deepEqual([get('Launch').milestone, get('Launch').dueDate, get('Launch').startDate], [true, '2027-03-09', '']);
  assert.deepEqual(get('Paint').waits, [get('Planks').id]);
  assert.equal(get('Paint').assignedTo, '');
  assert.equal(leftOut, 1);
});

test('files that cannot be opened say why', () => {
  assert.throws(() => reader.read(mpp({ password: true })), /password/);
  assert.throws(() => reader.read(container({ '   19': { Props: Buffer.alloc(20) } })), /2003 or older/);
  assert.throws(() => reader.read(container({ WordDocument: Buffer.alloc(20) })), /not a Microsoft Project file/);
  assert.throws(() => reader.read(Buffer.from('MPX,Microsoft Project,4.0')), /MPX/);
  assert.throws(() => reader.read(Buffer.from('hello')), /not a Microsoft Project file/);
  assert.throws(() => reader.read(Buffer.from('<html><body></body></html>')), /not made by Microsoft Project/);
  const whole = mpp();
  for (let size = 600; size < whole.length; size += 700)
    try {
      reader.read(whole.subarray(0, size));
    } catch (error) {
      assert.match(error.message, /damaged|not a Microsoft Project file/);
    }
});

/* ---------- XML ---------- */
const xmlTask = (uid, level, name, from, to, more = '') =>
  `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><OutlineLevel>${level}</OutlineLevel><Priority>500</Priority><Start>${from}T08:00:00</Start><Finish>${to}</Finish><PercentComplete>0</PercentComplete>${more}</Task>`;
const XML = `<?xml version="1.0" encoding="UTF-8"?><!-- made here --><Project xmlns="http://schemas.microsoft.com/project"><Name>boat.mpp</Name><CalendarUID>3</CalendarUID>
<Calendars><Calendar><UID>3</UID><IsBaseCalendar>1</IsBaseCalendar><WeekDays><WeekDay><DayType>1</DayType><DayWorking>0</DayWorking></WeekDay><WeekDay><DayType>7</DayType><DayWorking>1</DayWorking></WeekDay></WeekDays>
<Exceptions><Exception><TimePeriod><FromDate>2027-03-04T00:00:00</FromDate><ToDate>2027-03-05T23:59:00</ToDate></TimePeriod><Name>Boat fair</Name><DayWorking>0</DayWorking></Exception></Exceptions></Calendar></Calendars>
<Tasks>${xmlTask(0, 0, 'boat', '2027-03-01', '2027-03-03T17:00:00')}<Task><UID>7</UID><ID>7</ID><IsNull>1</IsNull></Task>
${xmlTask(1, 1, 'Nails &amp; <![CDATA[<glue>]]>', '2027-03-01', '2027-03-03T00:00:00', '<Work>PT12H30M0S</Work><Notes>Ask Ann&#10;first</Notes>')}
${xmlTask(2, 1, 'Sail', '2027-03-03', '2027-03-03T17:00:00', '<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type></PredecessorLink>')}</Tasks>
<Resources><Resource><UID>1</UID><Name>Lee, Ann</Name></Resource></Resources><Assignments><Assignment><TaskUID>1</TaskUID><ResourceUID>1</ResourceUID></Assignment></Assignments></Project>`;

test('an XML file of Project becomes a plan, with its working days', () => {
  for (const bytes of [Buffer.from(XML), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(XML, 'utf16le')])]) {
    const { plan, leftOut } = reader.toPlan(reader.read(bytes));
    const [nails, sail] = plan.tasks;
    assert.deepEqual([plan.title, plan.tasks.length, leftOut], ['boat', 2, 0]);
    assert.deepEqual([nails.title, nails.effort, nails.description, nails.assignedTo], ['Nails & <glue>', 12.5, 'Ask Ann\nfirst', 'Lee  Ann']);
    // It ends at midnight, so the day before is the last one.
    assert.deepEqual([nails.startDate, nails.dueDate], ['2027-03-01', '2027-03-02']);
    assert.deepEqual(sail.waits, [nails.id]);
    assert.deepEqual(plan.calendar, {
      days: [1, 2, 3, 4, 5, 6],
      holidays: [{ name: 'Boat fair', start: '2027-03-04', end: '2027-03-05' }]
    });
    assert.equal(work.isWorkday(plan, '2027-03-04'), false);
  }
  assert.throws(() => reader.read(Buffer.from(XML.slice(0, 900))), /damaged/);
});
test("the .mpp file made for the installed check opens under its own name, with the same tasks", () => {
  const { plan } = reader.toPlan(reader.read(mpp({ title: "Boat BDPcheck" })), {
    now: "2026-12-20T10:00:00.000Z",
  });
  assert.equal(plan.title, "Boat BDPcheck");
  assert.deepEqual(
    plan.tasks.map((task) => task.title),
    ["Hull", "Planks", "Paint", "Launch"],
  );
  const get = (title) => plan.tasks.find((task) => task.title === title);
  assert.deepEqual(
    [
      get("Planks").progress,
      get("Planks").priority,
      get("Planks").assignedTo,
      get("Planks").parent,
      get("Launch").milestone,
    ],
    ["completed", "high", "Ann, Ben", get("Hull").id, true],
  );
  assert.deepEqual(get("Paint").waits, [get("Planks").id]);
});

test("the installed check opens a real .mpp file and no longer lists it as not run", () => {
  const check = require("node:fs").readFileSync(
    require("node:path").join(
      __dirname,
      "..",
      "scripts",
      "verify-installed-acceptance.js",
    ),
    "utf8",
  );
  assert.match(check, /cases\.check\('OF-004 Project \.mpp file'/);
  assert.match(check, /fs\.writeFileSync\(file, mpp\(\{ title \}\)\)/);
  assert.doesNotMatch(check, /id: 'OF-004 Project \.mpp file'/);
});
