'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const reader = require('../src/planner-project-file.js');
const work = require('../src/planner-work.js');

/* ---------- a small .mpp file, made here ---------- */
const SECTOR = 512;
const END = 0xfffffffe;
const FREE = 0xffffffff;
const wide = text => Buffer.from(`${text}\0`, 'utf16le');
const numbers = (...values) => Buffer.concat(values.map(value => Buffer.from(Int32Array.of(value).buffer)));
const shorts = (...values) => Buffer.from(Uint16Array.from(values).buffer);
// Days since the last day of 1983, and the time in tenths of a minute.
const stamp = (date, hour) => shorts(hour * 600, (Date.parse(`${date}T00:00:00Z`) - Date.UTC(1983, 11, 31)) / 86400000);

// Writes the container: every stream in sectors of its own, and folders as a list to the right.
function container(files) {
  const entries = [
    {
      name: 'Root Entry',
      kind: 5,
      data: Buffer.alloc(0),
      left: FREE,
      right: FREE,
      inside: FREE
    }
  ];
  function addFolder(owner, inside) {
    let before = -1;
    for (const [name, value] of Object.entries(inside)) {
      const at = entries.length;
      const isFile = Buffer.isBuffer(value);
      entries.push({
        name,
        kind: isFile ? 2 : 1,
        data: isFile ? value : Buffer.alloc(0),
        left: FREE,
        right: FREE,
        inside: FREE
      });
      if (before < 0) entries[owner].inside = at;
      else entries[before].right = at;
      before = at;
      if (!isFile) addFolder(at, value);
    }
  }
  addFolder(0, files);
  const next = [];
  const sectors = [];
  function store(data) {
    if (!data.length) return END;
    const first = sectors.length;
    for (let at = 0; at < data.length; at += SECTOR) {
      sectors.push(Buffer.concat([data.subarray(at, at + SECTOR), Buffer.alloc(SECTOR)], SECTOR));
      next.push(at + SECTOR < data.length ? sectors.length : END);
    }
    return first;
  }
  const directory = Buffer.concat(
    entries.map(entry => {
      const part = Buffer.alloc(128);
      part.write(entry.name, 0, 'utf16le');
      part.writeUInt16LE((entry.name.length + 1) * 2, 64);
      part[66] = entry.kind;
      part.writeUInt32LE(entry.left, 68);
      part.writeUInt32LE(entry.right, 72);
      part.writeUInt32LE(entry.inside, 76);
      part.writeUInt32LE(store(entry.data), 116);
      part.writeUInt32LE(entry.data.length, 120);
      return part;
    })
  );
  const directoryAt = store(directory);
  const lists = Math.ceil((next.length + 8) / 128);
  const listAt = sectors.length;
  const list = Buffer.alloc(lists * SECTOR, 0xff);
  [...next, ...Array(lists).fill(0xfffffffd)].forEach((value, index) => list.writeUInt32LE(value, index * 4));
  const head = Buffer.alloc(SECTOR, 0);
  Buffer.from('d0cf11e0a1b11ae1', 'hex').copy(head);
  head.writeUInt16LE(9, 30);
  head.writeUInt16LE(6, 32);
  head.writeUInt32LE(lists, 44);
  head.writeUInt32LE(directoryAt, 48);
  // Nothing is small here, so every stream lies in ordinary sectors.
  head.writeUInt32LE(0, 56);
  head.writeUInt32LE(END, 60);
  head.writeUInt32LE(END, 68);
  head.fill(0xff, 76);
  for (let index = 0; index < lists; index += 1) head.writeUInt32LE(listAt + index, 76 + index * 4);
  return Buffer.concat([head, ...sectors, list]);
}
const props = items => {
  const parts = items.map(([key, data]) => Buffer.concat([numbers(data.length, key, 0), data, Buffer.alloc(data.length % 2)]));
  return Buffer.concat([Buffer.alloc(12), shorts(items.length, 0), ...parts]);
};
const place = (field, offset, category = 3) =>
  Buffer.concat([numbers(0), shorts(offset, 0, 0, 0), numbers(0x0b400000 + field), shorts(0, 0, category, 0), numbers(0)]);
function table(itemSize, rows, pieces = []) {
  let from = 0;
  const meta = rows.map(({ flags = 0, data }) => {
    const item = Buffer.alloc(itemSize);
    item.writeUInt32LE(flags, 0);
    item.writeUInt32LE(from, 4);
    from += data.length;
    return item;
  });
  let at = 0;
  const list = pieces.map(([id, key, data]) => {
    const item = Buffer.concat([numbers(id, at), shorts(key, 0)]);
    at += data.length + 4;
    return item;
  });
  return {
    FixedMeta: Buffer.concat([Buffer.alloc(16), ...meta]),
    FixedData: Buffer.concat(rows.map(row => row.data)),
    VarMeta: Buffer.concat([Buffer.alloc(24), ...list]),
    Var2Data: Buffer.concat(pieces.map(([, , data]) => Buffer.concat([numbers(data.length), data])))
  };
}
const row = ({ uid, id, level, percent = 0, priority = 500, minutes = 4800, hours = 0, start, finish }) => {
  const work = Buffer.alloc(8);
  work.writeDoubleLE(hours * 60000);
  return Buffer.concat([numbers(uid, id), shorts(level, percent, priority, 0), numbers(minutes), stamp(start, 8), stamp(finish, 17), work]);
};
const NOTE = "{\\rtf1\\ansi\\ansicpg1252{\\fonttbl{\\f0 Arial;}}\\f0 Caf\\'e9 first\\par then \\u8364?5\\par}";
function mpp(more = {}) {
  const tasks = [
    { data: Buffer.alloc(16) },
    { data: Buffer.alloc(16) },
    { data: Buffer.alloc(16) },
    {
      data: row({
        uid: 0,
        id: 0,
        level: 0,
        start: '2027-03-01',
        finish: '2027-03-09'
      })
    },
    {
      data: row({
        uid: 1,
        id: 1,
        level: 1,
        percent: 50,
        start: '2027-03-01',
        finish: '2027-03-05'
      })
    },
    {
      data: row({
        uid: 2,
        id: 2,
        level: 2,
        percent: 100,
        priority: 900,
        hours: 16,
        start: '2027-03-01',
        finish: '2027-03-02'
      })
    },
    {
      data: row({
        uid: 4,
        id: 3,
        level: 2,
        start: '2027-03-03',
        finish: '2027-03-05'
      })
    },
    {
      data: row({
        uid: 5,
        id: 4,
        level: 1,
        minutes: 0,
        start: '2027-03-09',
        finish: '2027-03-09'
      })
    },
    {
      flags: 2,
      data: row({
        uid: 9,
        id: 5,
        level: 1,
        start: '2027-03-09',
        finish: '2027-03-09'
      })
    }
  ];
  const names = [
    [0, 'Boat'],
    [1, 'Hull'],
    [2, 'Planks'],
    [4, 'Paint'],
    [5, 'Launch'],
    [9, 'Gone']
  ].map(([id, name]) => [id, 14, wide(name)]);
  const places = [
    place(86, 0),
    place(23, 4),
    place(249, 8, 2),
    place(32, 10, 2),
    place(25, 12, 2),
    place(29, 16),
    place(35, 20, 0x13),
    place(36, 24, 0x13),
    place(0, 28, 0x65),
    place(14, 0xffff, 8),
    place(15, 0xffff, 0x1d)
  ];
  const link = (id, before, after, kind) => ({
    data: Buffer.concat([numbers(id, before, after), shorts(kind, 0, 0, 0)])
  });
  return container({
    Props14: props([[893386752, Buffer.from([more.password ? 1 : 0])]]),
    '   114': {
      Props: props([
        [131092, Buffer.concat(places)],
        [131093, place(27, 0)],
        [131095, Buffer.concat([place(1, 4), place(2, 8)])]
      ]),
      TBkndTask: table(47, tasks, [...names, [2, 15, Buffer.from(`${NOTE}\0`, 'latin1')]]),
      TBkndRsc: table(
        37,
        [{ data: numbers(1, 0) }, { data: numbers(2, 0) }],
        [
          [1, 1, wide('Ann')],
          [2, 1, wide('Ben')]
        ]
      ),
      TBkndAssn: table(34, [{ data: numbers(1, 2, 1) }, { data: numbers(2, 2, 2) }, { flags: 1, data: numbers(3, 4, 2) }]),
      TBkndCons: table(10, [link(1, 2, 4, 1), link(2, 4, 5, 3), { flags: 1, data: link(3, 1, 5, 1).data }])
    }
  });
}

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
