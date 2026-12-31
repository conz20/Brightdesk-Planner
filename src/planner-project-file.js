// Opens Microsoft Project files: .mpp files of Project 2007 and newer, and the XML files that Project can save.
// Everything is read on this computer. Nothing is drawn here.
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./planner-work'));
  else root.BrightdeskPlannerProjectFile = factory(root.BrightdeskPlannerWork);
})(typeof window === 'undefined' ? globalThis : window, work => {
  'use strict';

  const MOST_BYTES = 200 * 1024 * 1024;
  const MOST_TASKS = 20000;
  const damaged = () => new Error('This Project file is damaged or not complete, so it cannot be opened.');

  /* ---------- the container: a small disk with folders and streams ---------- */
  const LAST = 0xfffffffa;
  const isContainer = bytes => [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((value, at) => bytes[at] === value);
  const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function joined(parts) {
    const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
      all.set(part, at);
      at += part.length;
    }
    return all;
  }
  const utf16 = new TextDecoder('utf-16le');
  function openContainer(bytes) {
    const head = viewOf(bytes);
    if (bytes.length < 1024) throw damaged();
    const size = 1 << head.getUint16(30, true);
    if (![512, 4096].includes(size)) throw damaged();
    const sectors = Math.ceil(bytes.length / size);
    const sector = number => {
      const from = (number + 1) * size;
      if (from >= bytes.length) throw damaged();
      const part = bytes.subarray(from, from + size);
      return part.length === size ? part : joined([part, new Uint8Array(size - part.length)]);
    };
    const numbers = part => {
      const view = viewOf(part);
      return Array.from({ length: part.length >> 2 }, (_, index) => view.getUint32(index * 4, true));
    };
    const places = numbers(bytes.subarray(76, 512));
    let more = head.getUint32(68, true);
    for (let count = 0; more < LAST; count += 1) {
      if (count > sectors) throw damaged();
      const list = numbers(sector(more));
      more = list.pop();
      places.push(...list);
    }
    const next = [];
    for (const place of places) if (place < LAST) for (const number of numbers(sector(place))) next.push(number);
    function chain(first) {
      const parts = [];
      for (let now = first; now < LAST; now = next[now] ?? LAST) {
        if (parts.length > sectors) throw damaged();
        parts.push(sector(now));
      }
      return joined(parts);
    }
    const directory = chain(head.getUint32(48, true));
    const list = viewOf(directory);
    const entries = [];
    for (let at = 0; at + 128 <= directory.length; at += 128)
      entries.push({
        name: utf16.decode(directory.subarray(at, at + Math.max(0, Math.min(64, list.getUint16(at + 64, true)) - 2))),
        kind: directory[at + 66],
        left: list.getUint32(at + 68, true),
        right: list.getUint32(at + 72, true),
        inside: list.getUint32(at + 76, true),
        first: list.getUint32(at + 116, true),
        size: list.getUint32(at + 120, true)
      });
    if (entries[0]?.kind !== 5) throw damaged();
    const smallDisk = chain(entries[0].first);
    const smallNext = numbers(chain(head.getUint32(60, true)));
    const limit = head.getUint32(56, true);
    const streams = new Map();
    const seen = new Set();
    const waiting = [[entries[0].inside, '']];
    while (waiting.length) {
      const [place, folder] = waiting.pop();
      const entry = entries[place];
      if (!entry || seen.has(place)) continue;
      seen.add(place);
      const path = folder + entry.name.trim();
      waiting.push([entry.left, folder], [entry.right, folder]);
      if (entry.kind === 1) waiting.push([entry.inside, `${path}/`]);
      if (entry.kind === 2) streams.set(path, entry);
    }
    return {
      has: path => streams.has(path),
      read(path) {
        const entry = streams.get(path);
        if (!entry) return new Uint8Array(0);
        if (entry.size >= limit) return chain(entry.first).subarray(0, entry.size);
        const parts = [];
        for (let now = entry.first; now < LAST; now = smallNext[now] ?? LAST) {
          if (parts.length * 64 > entry.size + 64) throw damaged();
          parts.push(smallDisk.subarray(now * 64, (now + 1) * 64));
        }
        return joined(parts).subarray(0, entry.size);
      }
    };
  }

  /* ---------- the tables of an .mpp file ---------- */
  // A list of numbered pieces of any length.
  function readProps(bytes) {
    const view = viewOf(bytes);
    const found = new Map();
    for (let at = 16; at + 12 <= bytes.length;) {
      const size = view.getInt32(at, true);
      const key = view.getInt32(at + 4, true);
      if (size < 1 || at + 12 + size > bytes.length) break;
      found.set(key, bytes.subarray(at + 12, at + 12 + size));
      at += 12 + size + (size % 2);
    }
    return found;
  }
  // Says for every field where it is kept: at a fixed place in a row, or among the pieces of any length.
  function readPlaces(bytes) {
    const places = new Map();
    if (!bytes) return places;
    const view = viewOf(bytes);
    let before = 0;
    let block = 0;
    for (let at = 0; at + 28 <= bytes.length; at += 28) {
      const offset = view.getUint16(at + 4, true);
      const field = view.getUint16(at + 12, true);
      const category = view.getUint16(at + 20, true);
      if (category === 0x0b || category === 0x64) continue;
      if (offset === 0xffff) {
        if (!places.has(field)) places.set(field, { key: field });
        continue;
      }
      if (offset < before) block += 1;
      before = offset;
      places.set(field, { block, offset });
    }
    return places;
  }
  function readTable(disk, folder, itemSize) {
    const meta = disk.read(`${folder}/FixedMeta`);
    const fixed = disk.read(`${folder}/FixedData`);
    const metaView = viewOf(meta);
    const items = [];
    for (let at = 16; at + itemSize <= meta.length; at += itemSize)
      items.push({
        flags: metaView.getUint32(at, true),
        from: metaView.getUint32(at + 4, true)
      });
    const starts = [...new Set(items.map(item => item.from))].sort((one, two) => one - two);
    const ends = new Map(starts.map((from, index) => [from, starts[index + 1] ?? fixed.length]));
    const rows = items.map(({ flags, from }) => ({
      flags,
      data: from < fixed.length ? fixed.subarray(from, Math.min(ends.get(from), fixed.length)) : new Uint8Array(0)
    }));

    const variable = disk.read(`${folder}/Var2Data`);
    const list = disk.read(`${folder}/VarMeta`);
    const pieces = new Map();
    const listView = viewOf(list);
    const variableView = viewOf(variable);
    for (let at = 24; at + 12 <= list.length; at += 12) {
      const from = listView.getUint32(at + 4, true);
      if (from + 4 > variable.length) continue;
      const size = variableView.getUint32(from, true);
      if (from + 4 + size > variable.length) continue;
      pieces.set(`${listView.getUint32(at, true)} ${listView.getUint16(at + 8, true)}`, variable.subarray(from + 4, from + 4 + size));
    }
    return { rows, piece: (id, key) => pieces.get(`${id} ${key}`) };
  }
  const words = bytes => (bytes ? utf16.decode(bytes).split('\0')[0].trim() : '');
  // Days since the last day of 1983, and tenths of a minute.
  function stamp(days, tenths) {
    if (days <= 1 || days === 0xffff) return '';
    return new Date(Date.UTC(1983, 11, 31) + days * 86400000 + (tenths === 0xffff ? 0 : tenths) * 6000).toISOString().slice(0, 16);
  }

  // Notes are kept as RTF. Only their words are wanted.
  const LEFT_OUT = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'generator', 'themedata', 'listtable', 'listoverridetable']);
  function fromRtf(text) {
    if (!text.startsWith('{\\rtf')) return text.trim();
    const page = Number(/\\ansicpg(\d+)/.exec(text)?.[1] || 1252);
    let decoder;
    try {
      decoder = new TextDecoder(`windows-${page}`);
    } catch {
      decoder = new TextDecoder('windows-1252');
    }
    const stack = [];
    let isHidden = false;
    let skip = 0;
    let after = 1;
    let out = '';
    const parts = text.matchAll(/\\'([0-9a-f]{2})((?:\\'[0-9a-f]{2})*)|\\([a-z]+)(-?\d+)? ?|\\([^a-z])|([{}])|([^\\{}\r\n]+)/gi);
    for (const [, hex, hexMore, word, number, sign, brace, plain] of parts) {
      if (brace === '{') stack.push([isHidden, after]);
      else if (brace === '}') [isHidden, after] = stack.pop() || [false, 1];
      else if (isHidden) continue;
      else if (hex) {
        const codes = [hex, ...(hexMore.match(/[0-9a-f]{2}/gi) || [])].map(code => parseInt(code, 16));
        out += decoder.decode(Uint8Array.from(codes.slice(skip)));
        skip = Math.max(0, skip - codes.length);
      } else if (word) {
        if (LEFT_OUT.has(word)) isHidden = true;
        else if (word === 'par' || word === 'line') out += '\n';
        else if (word === 'tab') out += '\t';
        else if (word === 'uc') after = Number(number ?? 1);
        else if (word === 'u') {
          out += String.fromCharCode((Number(number) + 65536) % 65536);
          skip = after;
        }
      } else if (sign) {
        if (sign === '*') isHidden = true;
        else if ('\\{}'.includes(sign)) out += sign;
        else if (sign === '~') out += ' ';
      } else if (plain) {
        out += plain.slice(skip);
        skip = Math.max(0, skip - plain.length);
      }
    }
    return out.replace(/\n{3,}/g, '\n\n').trim();
  }

  const TASK = {
    work: 0,
    name: 14,
    notes: 15,
    id: 23,
    priority: 25,
    duration: 29,
    percent: 32,
    start: 35,
    finish: 36,
    level: 249,
    uid: 86,
    ownStart: 1283,
    ownFinish: 1284
  };
  const MAPS = {
    task: [131092, 50331668],
    resource: [131093, 50331669],
    assignment: [131095, 50331671]
  };
  function readMpp(bytes) {
    const disk = openContainer(bytes);
    const version = [14, 12].find(number => disk.has(`1${number}/Props`));
    if (!version) {
      if (disk.has('19/Props') || disk.has('1/Props') || disk.has('Props9') || disk.has('Props8') || disk.has('1')) throw new Error(OLD);
      throw new Error('This is not a Microsoft Project file.');
    }
    const root = `1${version}`;
    // Only a file that asks for a password to open it has this set.
    if ((readProps(disk.read(`Props${version}`)).get(893386752)?.[0] ?? 0) & 1)
      throw new Error('This Project file has a password. Take the password away in Microsoft Project first, and then open it here.');
    const props = readProps(disk.read(`${root}/Props`));
    const placesOf = kind => readPlaces(MAPS[kind].map(key => props.get(key)).find(Boolean));
    const reader = (table, places, data, id) => {
      const view = viewOf(data);
      const at = (field, size) => {
        const place = places.get(field);
        return place?.block === 0 && place.offset + size <= data.length ? place.offset : -1;
      };
      const get = (field, size, read) => (at(field, size) < 0 ? 0 : read(at(field, size)));
      return {
        short: field => get(field, 2, offset => view.getUint16(offset, true)),
        int: field => get(field, 4, offset => view.getInt32(offset, true)),
        double: field => get(field, 8, offset => view.getFloat64(offset, true)),
        date: field => get(field, 4, offset => stamp(view.getUint16(offset + 2, true), view.getUint16(offset, true))) || '',
        piece: field => table.piece(id, places.get(field)?.key ?? field)
      };
    };

    const places = placesOf('task');
    if (!places.size) throw damaged();
    const table = readTable(disk, `${root}/TBkndTask`, 47);
    const uidAt = places.get(TASK.uid)?.offset ?? 0;
    const most = Math.max(...[...places.values()].filter(place => place.block === 0).map(place => place.offset)) + 2;
    const found = new Map();
    let title = '';
    table.rows.forEach(({ flags, data }, index) => {
      // Deleted tasks and empty lines stay in the file.
      if (index < 3 || flags & 2 || data.length < most * 0.75 || data.length < uidAt + 4) return;
      const uid = viewOf(data).getInt32(uidAt, true);
      if (uid < 0 || (found.has(uid) && flags & 4)) return;
      found.set(uid, data);
    });
    if (found.size > MOST_TASKS) throw new Error('This Project file has too many tasks to open.');
    const tasks = [...found].map(([uid, data]) => {
      const of = reader(table, places, data, uid);
      const note = of.piece(TASK.notes);
      return {
        uid,
        id: of.int(TASK.id),
        name: words(of.piece(TASK.name)),
        level: of.short(TASK.level),
        start: of.date(TASK.ownStart) || of.date(TASK.start),
        finish: of.date(TASK.ownFinish) || of.date(TASK.finish),
        percent: of.short(TASK.percent),
        priority: of.short(TASK.priority),
        isMilestone: of.int(TASK.duration) === 0,
        hours: of.double(TASK.work) / 60000,
        notes: note ? fromRtf(new TextDecoder('latin1').decode(note).split('\0')[0]) : ''
      };
    });
    title = tasks.find(task => task.uid === 0)?.name || '';

    const resourceTable = readTable(disk, `${root}/TBkndRsc`, 37);
    const resourcePlaces = placesOf('resource');
    const names = new Map();
    const resourceAt = resourcePlaces.get(27)?.offset ?? 0;
    for (const { flags, data } of resourceTable.rows) {
      if (flags & 2 || data.length < resourceAt + 4) continue;
      const uid = viewOf(data).getInt32(resourceAt, true);
      const name = words(resourceTable.piece(uid, 1));
      if (uid > 0 && name) names.set(uid, name);
    }
    const assignmentTable = readTable(disk, `${root}/TBkndAssn`, 34);
    const assignmentPlaces = placesOf('assignment');
    const people = [];
    for (const { flags, data } of assignmentTable.rows) {
      if (flags & 0xffff || data.length < 12) continue;
      const of = reader(assignmentTable, assignmentPlaces, data, 0);
      people.push([of.int(1), names.get(of.int(2))]);
    }
    const links = readTable(disk, `${root}/TBkndCons`, 10)
      .rows.filter(({ flags, data }) => !(flags & 0xffff) && data.length >= 14)
      .map(({ data }) => {
        const view = viewOf(data);
        return {
          before: view.getInt32(4, true),
          after: view.getInt32(8, true),
          kind: view.getUint16(12, true)
        };
      });
    return { title, tasks, people, links };
  }

  /* ---------- the XML files of Project ---------- */
  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const decoded = text =>
    text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, name) => {
      if (name[0] !== '#') return ENTITIES[name] ?? all;
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
  function readXml(text) {
    const root = { name: '', text: '', inside: [] };
    const stack = [root];
    for (const [, cdata, close, open, isEmpty, words_] of text.matchAll(
      /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<[?!][^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)(?:"[^"]*"|'[^']*'|[^"'>])*?(\/?)>|([^<]+)/g
    )) {
      const now = stack.at(-1);
      if (cdata !== undefined) now.text += cdata;
      else if (words_ !== undefined) now.text += decoded(words_);
      else if (close) {
        if (stack.length < 2 || now.name !== close.replace(/^.*:/, '')) throw damaged();
        stack.pop();
      } else if (open) {
        const item = { name: open.replace(/^.*:/, ''), text: '', inside: [] };
        now.inside.push(item);
        if (!isEmpty) stack.push(item);
      }
    }
    if (stack.length > 1) throw damaged();
    return root;
  }
  const all = (item, name) => (item?.inside || []).filter(other => other.name === name);
  const one = (item, name) => all(item, name)[0];
  const say = (item, name) => (one(item, name)?.text || '').trim();
  const list = (item, group, name) => all(one(item, group), name);
  // PT8H30M0S is eight and a half hours.
  const hoursIn = text => {
    const [, hours = 0, minutes = 0] = /^PT(?:(\d+)H)?(?:(\d+)M)?/.exec(text) || [];
    return Number(hours) + Number(minutes) / 60;
  };
  function readCalendar(project) {
    const calendars = list(project, 'Calendars', 'Calendar');
    const chosen =
      calendars.find(calendar => say(calendar, 'UID') === say(project, 'CalendarUID')) || calendars.find(calendar => say(calendar, 'IsBaseCalendar') === '1');
    if (!chosen) return null;
    const days = new Set([1, 2, 3, 4, 5]);
    const holidays = [];
    const free = (item, name) => {
      const time = one(item, 'TimePeriod');
      const [start, last] = [say(time, 'FromDate').slice(0, 10), say(time, 'ToDate').slice(0, 10)];
      if (work.isDay(start) && !holidays.some(holiday => holiday.start === start))
        holidays.push({
          name: name || 'Holiday',
          start,
          end: work.isDay(last) && last >= start ? last : start
        });
    };
    for (const day of list(chosen, 'WeekDays', 'WeekDay')) {
      const kind = Number(say(day, 'DayType'));
      const isWorking = say(day, 'DayWorking') === '1';
      if (kind >= 1 && kind <= 7) days[isWorking ? 'add' : 'delete'](kind - 1);
      else if (!isWorking) free(day, '');
    }
    for (const exception of list(chosen, 'Exceptions', 'Exception')) if (say(exception, 'DayWorking') !== '1') free(exception, say(exception, 'Name'));
    return days.size ? { days: [...days], holidays } : null;
  }
  function readProjectXml(text) {
    const project = one(readXml(text), 'Project');
    if (!project || !one(project, 'Tasks')) throw new Error('This XML file was not made by Microsoft Project.');
    const tasks = list(project, 'Tasks', 'Task').filter(task => say(task, 'IsNull') !== '1');
    if (tasks.length > MOST_TASKS) throw new Error('This Project file has too many tasks to open.');
    const names = new Map(list(project, 'Resources', 'Resource').map(item => [say(item, 'UID'), say(item, 'Name')]));
    return {
      title: say(project, 'Title') || say(project, 'Name').replace(/\.(mpp|xml)$/i, ''),
      tasks: tasks.map(task => ({
        uid: Number(say(task, 'UID')),
        id: Number(say(task, 'ID')),
        name: say(task, 'Name'),
        level: Number(say(task, 'OutlineLevel')),
        start: say(task, 'Start').slice(0, 16),
        finish: say(task, 'Finish').slice(0, 16),
        percent: Number(say(task, 'PercentComplete')),
        priority: Number(say(task, 'Priority') || 500),
        isMilestone: say(task, 'Milestone') === '1',
        hours: hoursIn(say(task, 'Work')),
        notes: say(task, 'Notes')
      })),
      people: list(project, 'Assignments', 'Assignment').map(item => [Number(say(item, 'TaskUID')), names.get(say(item, 'ResourceUID'))]),
      links: tasks.flatMap(task =>
        all(task, 'PredecessorLink').map(link => ({
          before: Number(say(link, 'PredecessorUID')),
          after: Number(say(task, 'UID')),
          kind: Number(say(link, 'Type') || 1)
        }))
      ),
      calendar: readCalendar(project)
    };
  }

  const OLD = 'This file was made by Project 2003 or older. Open it in a newer Microsoft Project, save it again, and then open it here.';
  function read(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.length > MOST_BYTES) throw new Error('This file is too large to open.');
    if (isContainer(bytes)) {
      try {
        return readMpp(bytes);
      } catch (error) {
        // A number that points outside the file.
        throw error instanceof RangeError ? damaged() : error;
      }
    }
    const isWide = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0x3c && bytes[1] === 0);
    const text = new TextDecoder(isWide ? 'utf-16le' : 'utf-8').decode(bytes);
    if (text.startsWith('MPX')) throw new Error('This is an old MPX file. Open it in Microsoft Project, save it as XML or .mpp, and then open it here.');
    if (!/^\s*</.test(text)) throw new Error('This is not a Microsoft Project file.');
    return readProjectXml(text);
  }

  /* ---------- a plan out of it ---------- */
  const FINISH_TO_START = 1;
  // Something that ends at midnight ends on the day before.
  const lastDay = ({ start, finish }) =>
    finish.endsWith('T00:00') && finish.slice(0, 10) > start.slice(0, 10) ? work.shiftDay(finish.slice(0, 10), -1) : finish.slice(0, 10);
  function toPlan(project, { name = '', now = new Date().toISOString() } = {}) {
    const newId = () => globalThis.crypto.randomUUID();
    const rows = project.tasks.filter(task => task.uid !== 0 && task.level > 0 && task.name).sort((a, b) => a.id - b.id);
    if (!rows.length) throw new Error('There are no tasks in this Project file.');
    const ids = new Map(rows.map(task => [task.uid, newId()]));
    const buckets = [];
    const bucketFor = title => {
      const found = buckets.find(bucket => bucket.name.toLowerCase() === title.toLowerCase());
      if (found) return found.id;
      buckets.push({ id: newId(), name: title, order: buckets.length });
      return buckets.at(-1).id;
    };
    const path = [];
    const tasks = rows.map((row, index) => {
      while (path.length && path.at(-1).level >= row.level) path.pop();
      const parent = path.at(-1);
      const isGroup = (rows[index + 1]?.level || 0) > row.level;
      const title = row.name.slice(0, 160);
      // Every large group of the project gets a bucket of its own.
      const bucketId = parent?.bucketId || bucketFor(isGroup ? title : 'Tasks');
      path.push({ level: row.level, id: ids.get(row.uid), bucketId });
      const people = [...new Set(project.people.filter(([uid, person]) => uid === row.uid && person).map(([, person]) => person.replace(/[,;]/g, ' ')))];
      const [startDate, dueDate] = [row.start.slice(0, 10), row.finish ? lastDay(row) : ''];
      const task = {
        id: ids.get(row.uid),
        title,
        bucketId,
        priority: row.priority > 500 ? 'high' : row.priority < 500 ? 'low' : 'normal',
        progress: row.percent >= 100 ? 'completed' : row.percent > 0 ? 'in-progress' : 'not-started',
        startDate: startDate && dueDate && startDate > dueDate ? dueDate : startDate,
        dueDate,
        description: row.notes,
        assignedTo: people.join(', '),
        labels: [],
        createdAt: now,
        updatedAt: now
      };
      if (parent) task.parent = parent.id;
      if (row.isMilestone && !isGroup) {
        task.milestone = true;
        task.dueDate = work.end(task);
        task.startDate = '';
      }
      const hours = Math.round(row.hours * 100) / 100;
      if (hours > 0 && !isGroup) task.effort = hours;
      if (task.progress === 'completed') task.doneAt = work.end(task) || now.slice(0, 10);
      return task;
    });
    const byId = new Map(tasks.map(task => [task.id, task]));
    const plan = {
      id: newId(),
      title: (project.title || name || 'Project').slice(0, 160),
      description: '',
      buckets,
      tasks,
      createdAt: now,
      updatedAt: now
    };
    let leftOut = 0;
    for (const { before, after, kind } of project.links) {
      const [first, then] = [byId.get(ids.get(before)), byId.get(ids.get(after))];
      if (!first || !then) continue;
      // Only "begins when the other one is finished" exists in a plan.
      if (kind !== FINISH_TO_START || work.leadsTo(plan, then.id, first.id)) leftOut += 1;
      else then.waits = [...new Set([...(then.waits || []), first.id])];
    }
    work.rollUp(plan);
    return {
      plan: project.calendar ? work.setCalendar(plan, project.calendar) : plan,
      leftOut
    };
  }

  return Object.freeze({ read, toPlan, fromRtf });
});
