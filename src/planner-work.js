// Labels, repeats, milestones, own fields, tasks that wait for others, and sprints. Only the rules: nothing is drawn here.
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrightdeskPlannerWork = api;
})(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';

  const DAY = 86400000;
  const at = date => Date.parse(`${date}T00:00:00Z`);
  const textOf = time => new Date(time).toISOString().slice(0, 10);
  const shiftDay = (date, by) => textOf(at(date) + by * DAY);
  const daysBetween = (from, to) => Math.round((at(to) - at(from)) / DAY);
  const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(at(value)) && textOf(at(value)) === value;
  const newId = () => globalThis.crypto.randomUUID();
  const begin = task => task.startDate || task.dueDate || '';
  const end = task => task.dueDate || task.startDate || '';
  const copy = plan => ({
    ...plan,
    tasks: plan.tasks.map(task => ({ ...task }))
  });
  function nameOf(value, what) {
    const name = String(value ?? '')
      .trim()
      .slice(0, 60);
    if (!name) throw new Error(`Give the ${what} a name.`);
    return name;
  }

  /* ---------- labels ---------- */
  const LABELS = [
    ['pink', 'Pink'],
    ['red', 'Red'],
    ['orange', 'Orange'],
    ['yellow', 'Yellow'],
    ['lime', 'Lime'],
    ['green', 'Green'],
    ['teal', 'Teal'],
    ['sky', 'Sky'],
    ['blue', 'Blue'],
    ['purple', 'Purple'],
    ['brown', 'Brown'],
    ['grey', 'Grey']
  ];
  const colourName = id => LABELS.find(([label]) => label === id)?.[1];
  const labelName = (plan, id) => plan.labelNames?.[id] || colourName(id) || id;
  function renameLabel(plan, id, name) {
    if (!colourName(id)) throw new Error('This label was not found.');
    const labelNames = { ...plan.labelNames };
    const next = String(name ?? '')
      .trim()
      .slice(0, 40);
    if (next && next !== colourName(id)) labelNames[id] = next;
    else delete labelNames[id];
    return { ...copy(plan), labelNames };
  }

  /* ---------- repeats ---------- */
  const REPEATS = [
    ['day', 'Every day'],
    ['weekday', 'Every weekday'],
    ['week', 'Every week'],
    ['month', 'Every month'],
    ['year', 'Every year']
  ];
  const UNITS = { day: 'days', week: 'weeks', month: 'months', year: 'years' };
  const repeatText = ({ unit, every = 1 }) => (every > 1 && UNITS[unit] ? `Every ${every} ${UNITS[unit]}` : REPEATS.find(([id]) => id === unit)[1]);
  function cleanRepeat(repeat, task) {
    if (!repeat) return undefined;
    const { unit } = repeat;
    if (!REPEATS.some(([id]) => id === unit)) throw new Error('Choose how often the task repeats.');
    const every = unit === 'weekday' ? 1 : Number(repeat.every ?? 1);
    if (!Number.isInteger(every) || every < 1 || every > 99) throw new Error('A task repeats every 1 to 99 days, weeks, months or years.');
    if (!end(task)) throw new Error('A task that repeats needs a date first.');
    // The 31st stays the 31st, also after a shorter month.
    const day = Number(repeat.day || end(task).slice(8));
    return {
      unit,
      every,
      ...(unit === 'month' || unit === 'year' ? { day } : {})
    };
  }
  function nextDate(date, { unit, every = 1, day }) {
    if (unit === 'day') return shiftDay(date, every);
    if (unit === 'week') return shiftDay(date, every * 7);
    if (unit === 'weekday') {
      let next = shiftDay(date, 1);
      while ([0, 6].includes(new Date(at(next)).getUTCDay())) next = shiftDay(next, 1);
      return next;
    }
    const [year, month, number] = date.split('-').map(Number);
    const to = month - 1 + every * (unit === 'year' ? 12 : 1);
    const last = new Date(Date.UTC(year, to + 1, 0)).getUTCDate();
    return textOf(Date.UTC(year, to, Math.min(day || number, last)));
  }
  // The next one of a finished task: the first date after it that is not already over.
  function nextTask(task, today) {
    let due = nextDate(end(task), task.repeat);
    while (due < today) due = nextDate(due, task.repeat);
    const by = daysBetween(end(task), due);
    const { comments, waits, ...rest } = task;
    return {
      ...rest,
      id: newId(),
      progress: 'not-started',
      startDate: task.startDate && shiftDay(task.startDate, by),
      dueDate: task.dueDate && shiftDay(task.dueDate, by),
      ...(task.steps
        ? {
            steps: task.steps.map(step => ({
              ...step,
              id: newId(),
              done: false
            }))
          }
        : {})
    };
  }

  /* ---------- own fields ---------- */
  const FIELD_TYPES = [
    ['text', 'Text'],
    ['number', 'Number'],
    ['date', 'Date'],
    ['choice', 'Choice'],
    ['yes', 'Yes or no']
  ];
  const listed = options => [...new Set((options || []).map(option => String(option).trim().slice(0, 60)).filter(Boolean))];
  function cleanField({ id, name, type, options }, others) {
    const field = { id: id || newId(), name: nameOf(name, 'field'), type };
    if (!FIELD_TYPES.some(([kind]) => kind === type)) throw new Error('Choose a kind of field.');
    if (others.some(other => other.id !== field.id && other.name.toLowerCase() === field.name.toLowerCase()))
      throw new Error('A field with that name already exists.');
    if (type === 'choice') {
      field.options = listed(options);
      if (!field.options.length) throw new Error('Write at least one choice.');
    }
    return field;
  }
  function cleanValue(field, value) {
    const text = String(value ?? '').trim();
    if (field.type === 'yes') return value === true ? true : undefined;
    if (!text) return undefined;
    if (field.type === 'number') {
      const number = Number(text);
      if (!Number.isFinite(number)) throw new Error(`Write a number for ${field.name}.`);
      return number;
    }
    if (field.type === 'date' && !isDay(text)) throw new Error(`Choose a date for ${field.name}.`);
    if (field.type === 'choice' && !field.options.includes(text)) return undefined;
    return text.slice(0, 500);
  }
  const fieldText = (field, value) => (value === undefined ? '' : value === true ? 'Yes' : String(value));
  function cleanValues(values, fields = []) {
    const kept = Object.fromEntries(fields.map(field => [field.id, cleanValue(field, values?.[field.id])]).filter(([, value]) => value !== undefined));
    return Object.keys(kept).length ? kept : undefined;
  }
  function setFields(plan, fields) {
    if (fields.length > 10) throw new Error('A plan has at most 10 fields of its own.');
    const next = { ...copy(plan), fields };
    next.tasks.forEach(task => put(task, 'fields', cleanValues(task.fields, fields)));
    return next;
  }
  const addField = (plan, input) => setFields(plan, [...(plan.fields || []), cleanField(input, plan.fields || [])]);
  const updateField = (plan, id, patch) =>
    setFields(
      plan,
      (plan.fields || []).map(field => (field.id === id ? cleanField({ ...field, ...patch, id, type: field.type }, plan.fields) : field))
    );
  const deleteField = (plan, id) =>
    setFields(
      plan,
      (plan.fields || []).filter(field => field.id !== id)
    );

  /* ---------- tasks that wait for other tasks ---------- */
  const followers = (plan, id) => plan.tasks.filter(task => task.waits?.includes(id));
  // Who waits for each task, found in one pass, so long plans are not searched again for every task.
  function followersOf(plan) {
    const after = new Map();
    for (const task of plan.tasks) {
      for (const id of new Set(task.waits || [])) {
        if (after.has(id)) after.get(id).push(task);
        else after.set(id, [task]);
      }
    }
    return id => after.get(id) || [];
  }
  function leadsTo(plan, from, to, after = followersOf(plan)) {
    const seen = new Set([from]);
    // The set grows while it is read, which visits every task that follows, however long the chain is.
    for (const id of seen) {
      if (id === to) return true;
      for (const task of after(id)) seen.add(task.id);
    }
    return false;
  }
  function cleanWaits(waits, plan, id) {
    const known = [...new Set(waits || [])].filter(other => plan.tasks.some(task => task.id === other));
    const after = known.length ? followersOf(plan) : null;
    if (known.some(other => leadsTo(plan, id, other, after))) throw new Error('These tasks would wait for each other.');
    return known.length ? known : undefined;
  }
  // The day after the task before it. A milestone takes no time, so it can be on the last day of that task.
  const gap = (before, after) => (after.milestone ? 0 : 1);
  const isOpen = task => task.progress !== 'completed';
  const waitsFor = (plan, task) => plan.tasks.filter(other => task.waits?.includes(other.id) && isOpen(other));
  // Tasks that would begin too early move along and keep their length. Nothing is ever moved forward by itself.
  function settle(plan, ids) {
    const waiting = [...ids];
    const byId = new Map(plan.tasks.map(task => [task.id, task]));
    const afterTask = followersOf(plan);
    for (let at = 0; at < waiting.length; at += 1) {
      const before = byId.get(waiting[at]);
      if (!before || !end(before)) continue;
      for (const after of afterTask(before.id)) {
        if (!isOpen(after) || !begin(after)) continue;
        const first = shiftDay(end(before), gap(before, after));
        if (begin(after) >= first) continue;
        const by = daysBetween(begin(after), first);
        if (after.startDate) after.startDate = shiftDay(after.startDate, by);
        if (after.dueDate) after.dueDate = shiftDay(after.dueDate, by);
        waiting.push(after.id);
      }
    }
    return plan;
  }
  // How many days each unfinished task can be late before the whole plan ends later. None: it is on the critical path.
  function slackOf(plan) {
    const tasks = plan.tasks.filter(task => isOpen(task) && end(task));
    const last = tasks.reduce((late, task) => (end(task) > late ? end(task) : late), '');
    const counted = new Set(tasks);
    const after = followersOf(plan);
    const next = new Map(tasks.map(task => [task.id, after(task.id).filter(other => counted.has(other))]));
    const known = new Map();
    const open = new Set();
    for (const task of tasks) {
      const path = [task];
      while (path.length) {
        const now = path[path.length - 1];
        if (known.has(now.id)) {
          path.pop();
          continue;
        }
        // Everything after a task comes first. A damaged plan that goes in a circle is not followed twice.
        const missing = open.has(now.id) ? [] : next.get(now.id).filter(other => !known.has(other.id) && !open.has(other.id));
        open.add(now.id);
        if (missing.length) {
          path.push(...missing);
          continue;
        }
        let day = last;
        for (const other of next.get(now.id)) {
          if (!known.has(other.id)) continue;
          const limit = shiftDay(known.get(other.id), -daysBetween(begin(other), end(other)) - gap(now, other));
          if (limit < day) day = limit;
        }
        known.set(now.id, day);
        path.pop();
      }
    }
    return new Map(tasks.map(task => [task.id, Math.max(0, daysBetween(end(task), known.get(task.id)))]));
  }

  /* ---------- sprints ---------- */
  function cleanSprint({ id, name, start, end: last }) {
    if (!isDay(start) || !isDay(last)) throw new Error('A sprint needs a first and a last day.');
    if (last < start) throw new Error('A sprint cannot end before it begins.');
    return {
      id: id || newId(),
      name: nameOf(name, 'sprint'),
      start,
      end: last
    };
  }
  const inOrder = sprints => [...sprints].sort((one, two) => one.start.localeCompare(two.start) || one.name.localeCompare(two.name));
  const addSprint = (plan, input) => ({
    ...copy(plan),
    sprints: inOrder([...(plan.sprints || []), cleanSprint(input)])
  });
  const updateSprint = (plan, id, patch) => ({
    ...copy(plan),
    sprints: inOrder((plan.sprints || []).map(sprint => (sprint.id === id ? cleanSprint({ ...sprint, ...patch, id }) : sprint)))
  });
  function deleteSprint(plan, id) {
    const next = {
      ...copy(plan),
      sprints: (plan.sprints || []).filter(sprint => sprint.id !== id)
    };
    next.tasks.forEach(task => task.sprintId === id && delete task.sprintId);
    return next;
  }
  // The next sprint follows the last one and is as long. The first lasts two weeks and begins on a Monday.
  function suggestSprint(plan, today) {
    const last = plan.sprints?.at(-1);
    const name = `Sprint ${(plan.sprints?.length || 0) + 1}`;
    if (last) {
      const start = shiftDay(last.end, 1);
      return {
        name,
        start,
        end: shiftDay(start, daysBetween(last.start, last.end))
      };
    }
    const start = shiftDay(today, (8 - new Date(at(today)).getUTCDay()) % 7);
    return { name, start, end: shiftDay(start, 13) };
  }
  // What was not finished goes to the next sprint, or back to the backlog.
  function carryOver(plan, id) {
    const at = (plan.sprints || []).findIndex(sprint => sprint.id === id);
    const to = plan.sprints?.[at + 1]?.id;
    const next = copy(plan);
    next.tasks.filter(task => task.sprintId === id && isOpen(task)).forEach(task => put(task, 'sprintId', to));
    return next;
  }

  /* ---------- keeping a task in order ---------- */
  function put(task, name, value) {
    if (value === undefined || value === '') delete task[name];
    else task[name] = value;
  }
  const KEYS = ['milestone', 'repeat', 'fields', 'waits', 'sprintId'];
  const pick = patch => Object.fromEntries(KEYS.filter(key => Object.hasOwn(patch, key)).map(key => [key, patch[key]]));
  function tidy(task, plan) {
    put(task, 'milestone', task.milestone === true ? true : undefined);
    // A milestone is one day.
    if (task.milestone) {
      task.dueDate = end(task);
      task.startDate = '';
    }
    put(task, 'repeat', cleanRepeat(task.repeat, task));
    put(task, 'fields', cleanValues(task.fields, plan.fields));
    put(task, 'waits', cleanWaits(task.waits, plan, task.id));
    put(task, 'sprintId', plan.sprints?.some(sprint => sprint.id === task.sprintId) ? task.sprintId : undefined);
    return task;
  }
  // After a change: another date for a repeat, the next one when it is finished, and the tasks that wait.
  function afterChange(plan, before, task, today) {
    if (task.repeat && end(before) !== end(task) && task.repeat.day) task.repeat = { ...task.repeat, day: Number(end(task).slice(8)) };
    if (task.repeat && isOpen(before) && !isOpen(task)) {
      const next = nextTask(task, today);
      delete task.repeat;
      plan.tasks.push(next);
    }
    return settle(plan, [...(task.waits || []), task.id]);
  }

  return Object.freeze({
    LABELS,
    REPEATS,
    UNITS,
    FIELD_TYPES,
    labelName,
    renameLabel,
    repeatText,
    nextDate,
    addField,
    updateField,
    deleteField,
    fieldText,
    followers,
    leadsTo,
    waitsFor,
    slackOf,
    addSprint,
    updateSprint,
    deleteSprint,
    suggestSprint,
    carryOver,
    shiftDay,
    daysBetween,
    begin,
    end,
    pick,
    tidy,
    afterChange
  });
});
