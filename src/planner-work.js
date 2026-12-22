// Labels, repeats, milestones, own fields, working days, subtasks, tasks that wait for others, and sprints. Only the rules: nothing is drawn here.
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

  /* ---------- working days ---------- */
  // Without a calendar of its own, every day counts in a plan.
  const MOST_DAYS = 3660;
  const weekday = date => new Date(at(date)).getUTCDay();
  function isHoliday({ start, end: last, isYearly }, date) {
    if (!isYearly) return date >= start && date <= last;
    const [from, to, day] = [start, last, date].map(value => value.slice(5));
    return from <= to ? day >= from && day <= to : day >= from || day <= to;
  }
  const holidayOn = (plan, date) => plan.calendar?.holidays.find(holiday => isHoliday(holiday, date));
  const isWorkday = (plan, date) => !plan.calendar || (plan.calendar.days.includes(weekday(date)) && !holidayOn(plan, date));
  function nearWorkday(plan, date, by = 1) {
    let day = date;
    for (let turn = 0; turn < MOST_DAYS && !isWorkday(plan, day); turn += 1) day = shiftDay(day, by);
    return day;
  }
  function addWorkdays(plan, date, count) {
    const by = count < 0 ? -1 : 1;
    let day = nearWorkday(plan, date, by);
    for (let turn = 0; turn < Math.abs(count); turn += 1) day = nearWorkday(plan, shiftDay(day, by), by);
    return day;
  }
  function workdays(plan, from, to) {
    if (from > to) return 0;
    if (!plan.calendar) return daysBetween(from, to) + 1;
    let count = 0;
    for (let day = from; day <= to; day = shiftDay(day, 1)) if (isWorkday(plan, day)) count += 1;
    return count;
  }
  function setCalendar(plan, { days, holidays = [] }) {
    const kept = [...new Set(days.map(Number))].filter(day => day >= 0 && day <= 6).sort();
    if (!kept.length) throw new Error('Choose at least one working day.');
    const free = holidays.map(({ name, start, end: last, isYearly }) => {
      if (!isDay(start) || !isDay(last || start)) throw new Error('A holiday needs a date.');
      if (last && last < start) throw new Error('A holiday cannot end before it begins.');
      return { name: nameOf(name, 'holiday'), start, end: last || start, ...(isYearly ? { isYearly: true } : {}) };
    });
    const { calendar, ...next } = copy(plan);
    if (kept.length === 7 && !free.length) return next;
    return { ...next, calendar: { days: kept, holidays: free.sort((one, two) => one.start.localeCompare(two.start)) } };
  }

  /* ---------- how tasks belong together ---------- */
  // Everything that links tasks, found in one pass, so a long plan is not searched again for every task.
  function linksOf(plan) {
    const byId = new Map();
    const children = new Map();
    const after = new Map();
    const add = (map, id, task) => (map.has(id) ? map.get(id).push(task) : map.set(id, [task]));
    for (const task of plan.tasks) {
      if (!byId.has(task.id)) byId.set(task.id, task);
      if (task.parent !== undefined) add(children, task.parent, task);
      for (const id of new Set(task.waits || [])) add(after, id, task);
    }
    const links = {
      byId,
      children: id => children.get(id) || [],
      after: id => after.get(id) || [],
      above(task) {
        const found = [];
        for (let next = byId.get(task.parent); next; next = byId.get(next.parent)) found.push(next);
        return found;
      },
      leaves(task) {
        const inside = [];
        const walk = id => links.children(id).forEach(other => (children.has(other.id) ? walk(other.id) : inside.push(other)));
        walk(task.id);
        return inside.length ? inside : [task];
      }
    };
    // The deepest parents come first, because the ones above them are made from them.
    links.parents = plan.tasks
      .filter(task => children.has(task.id))
      .map(task => [task, links.above(task).length])
      .sort(([, one], [, two]) => two - one)
      .map(([task]) => task);
    return links;
  }

  /* ---------- subtasks ---------- */
  const isDoneTask = task => task.progress === 'completed';
  const childrenOf = (plan, id) => plan.tasks.filter(task => task.parent === id);
  const isParent = (plan, id) => plan.tasks.some(task => task.parent === id);
  const insideOf = (plan, id) => childrenOf(plan, id).flatMap(task => [task, ...insideOf(plan, task.id)]);
  // The tasks that are really done one by one: the subtasks at the very bottom, or the task itself.
  const leavesOf = (plan, task) => {
    const inside = insideOf(plan, task.id).filter(other => !isParent(plan, other.id));
    return inside.length ? inside : [task];
  };
  function above(plan, task) {
    const found = plan.tasks.find(other => other.id === task.parent);
    return found ? [found, ...above(plan, found)] : [];
  }
  function cleanParent(parent, plan, id) {
    const found = plan.tasks.find(task => task.id === parent);
    if (!found) return undefined;
    if (parent === id || above(plan, found).some(task => task.id === id)) throw new Error('A task cannot be inside itself.');
    if (above(plan, found).length >= 9) throw new Error('Subtasks go at most ten deep.');
    return parent;
  }
  // Every task with its subtasks right under it, and how deep it is.
  function outline(plan, tasks = plan.tasks) {
    const shown = new Set(tasks.map(task => task.id));
    const top = task => !above(plan, task).some(other => shown.has(other.id));
    const walk = (task, depth) => [
      { task, depth, hasInside: isParent(plan, task.id) },
      ...tasks.filter(other => other !== task && above(plan, other).find(item => shown.has(item.id))?.id === task.id).flatMap(other => walk(other, depth + 1))
    ];
    return tasks.filter(top).flatMap(task => walk(task, 0));
  }
  // Dates, progress and hours of a task come from its subtasks. Gives the tasks that got another last day.
  function rollUp(plan, links = linksOf(plan), parents = links.parents) {
    const moved = [];
    for (const task of parents) {
      const inside = links.children(task.id);
      const last = end(task);
      const dated = inside.filter(end);
      if (dated.length) {
        task.startDate = dated.map(begin).sort()[0];
        task.dueDate = dated.map(end).sort().at(-1);
      }
      task.progress = inside.every(isDoneTask) ? 'completed' : inside.every(other => other.progress === 'not-started') ? 'not-started' : 'in-progress';
      const hours = inside.reduce((sum, other) => sum + (other.effort || 0), 0);
      if (hours) task.effort = hours;
      if (end(task) !== last) moved.push(task.id);
    }
    return moved;
  }
  function cleanEffort(value) {
    if (value === undefined || value === null || String(value).trim() === '') return undefined;
    const hours = Number(value);
    if (!Number.isFinite(hours) || hours < 0 || hours > 100000) throw new Error('Write the effort in hours, such as 4 or 2.5.');
    return hours || undefined;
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
  function nextDate(date, { unit, every = 1, day }, plan = {}) {
    if (unit === 'day') return shiftDay(date, every);
    if (unit === 'week') return shiftDay(date, every * 7);
    if (unit === 'weekday') {
      let next = shiftDay(date, 1);
      if (plan.calendar) return nearWorkday(plan, next);
      while ([0, 6].includes(new Date(at(next)).getUTCDay())) next = shiftDay(next, 1);
      return next;
    }
    const [year, month, number] = date.split('-').map(Number);
    const to = month - 1 + every * (unit === 'year' ? 12 : 1);
    const last = new Date(Date.UTC(year, to + 1, 0)).getUTCDate();
    return textOf(Date.UTC(year, to, Math.min(day || number, last)));
  }
  // The next one of a finished task: the first date after it that is not already over.
  function nextTask(task, today, plan) {
    let due = nextDate(end(task), task.repeat, plan);
    while (due < today) due = nextDate(due, task.repeat, plan);
    const by = daysBetween(end(task), due);
    const { comments, waits, history, doneAt, ...rest } = task;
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
  // What follows when the beginning or the end of a task moves. A task with subtasks begins with all of them and ends
  // with the last one.
  function movesOf(links, id, side) {
    if (side === 'begin') {
      const inside = links.children(id);
      return inside.length ? inside.map(task => [task.id, 'begin']) : [[id, 'end']];
    }
    const parent = links.byId.get(id)?.parent;
    return [...links.after(id).map(task => [task.id, 'begin']), ...(parent ? [[parent, 'end']] : [])];
  }
  // Whether moving the beginning of one task can move the end of another.
  function leadsTo(plan, from, to, links = linksOf(plan)) {
    if (from === to) return true;
    const seen = new Set();
    const waiting = [[from, 'begin']];
    while (waiting.length) {
      const [id, side] = waiting.pop();
      const key = `${side} ${id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (side === 'end' && id === to) return true;
      waiting.push(...movesOf(links, id, side));
    }
    return false;
  }
  // Whether any task would wait for itself. Every place is visited once, however many tasks wait.
  function hasLoop(plan) {
    const links = linksOf(plan);
    const done = new Map();
    for (const task of plan.tasks) {
      const path = [];
      const enter = (id, side) => {
        const key = `${side} ${id}`;
        if (done.has(key)) return done.get(key) === false;
        done.set(key, false);
        path.push({ key, next: movesOf(links, id, side) });
        return false;
      };
      enter(task.id, 'begin');
      while (path.length) {
        const here = path.at(-1);
        const step = here.next.pop();
        if (!step) {
          done.set(here.key, true);
          path.pop();
        } else if (enter(...step)) return true;
      }
    }
    return false;
  }
  function cleanWaits(waits, plan, id) {
    const known = [...new Set(waits || [])].filter(other => plan.tasks.some(task => task.id === other));
    const links = known.length ? linksOf(plan) : null;
    if (known.some(other => leadsTo(plan, id, other, links))) throw new Error('These tasks would wait for each other.');
    return known.length ? known : undefined;
  }
  // The day after the task before it. A milestone takes no time, so it can be on the last day of that task.
  const gap = (before, after) => (after.milestone ? 0 : 1);
  const isOpen = task => task.progress !== 'completed';
  const waitsFor = (plan, task) => plan.tasks.filter(other => task.waits?.includes(other.id) && isOpen(other));
  // Tasks that would begin too early move along and keep their length. Nothing is ever moved forward by itself.
  function settle(plan, ids) {
    const links = linksOf(plan);
    const place = new Map(links.parents.map((task, index) => [task, index]));
    const waiting = [...ids, ...rollUp(plan, links)];
    const openOf = task => links.leaves(task).filter(other => isOpen(other) && begin(other));
    for (let turn = 0; turn < waiting.length; turn += 1) {
      const before = links.byId.get(waiting[turn]);
      if (!before || !end(before)) continue;
      for (const after of links.after(before.id)) {
        const moving = openOf(after);
        if (!moving.length) continue;
        const now = moving.map(begin).sort()[0];
        const first = shiftDay(end(before), gap(before, after));
        if (now >= first) continue;
        const by = daysBetween(now, first);
        for (const task of moving) {
          // It begins on a working day and takes as many of them as before.
          const length = Math.max(1, workdays(plan, begin(task), end(task)));
          const day = shiftDay(begin(task), by);
          const start = task.milestone ? day : nearWorkday(plan, day);
          const last = task.milestone ? day : addWorkdays(plan, start, length - 1);
          if (task.startDate) task.startDate = start;
          if (task.dueDate) task.dueDate = last;
          waiting.push(task.id);
        }
        // Only what is above the moved tasks can have changed.
        const changed = [...new Set(moving.flatMap(links.above))].sort((one, two) => place.get(one) - place.get(two));
        waiting.push(after.id, ...rollUp(plan, links, changed));
      }
    }
    return plan;
  }
  // How many days each unfinished task can be late before the whole plan ends later. None: it is on the critical path.
  function slackOf(plan) {
    const links = linksOf(plan);
    const parents = new Set(links.parents);
    const tasks = plan.tasks.filter(task => isOpen(task) && end(task) && !parents.has(task));
    const counted = new Set(tasks);
    const last = tasks.reduce((late, task) => (end(task) > late ? end(task) : late), '');
    const rooms = new Map();
    const followed = new Map();
    const nextOf = task => {
      if (!followed.has(task)) {
        const groups = [task, ...links.above(task)]
          .flatMap(item => links.after(item.id))
          .map(after => ({ after, inside: links.leaves(after).filter(other => counted.has(other)) }));
        followed.set(
          task,
          groups.filter(({ inside }) => inside.length)
        );
      }
      return followed.get(task);
    };
    function roomOf(task) {
      const limits = nextOf(task).map(({ after, inside }) => {
        // All subtasks move together, so the one with the least room decides. In a damaged plan that goes in a circle there is none.
        const least = inside.reduce((room, other) => Math.min(room, rooms.get(other.id) ?? 0), Infinity);
        const first = addWorkdays(plan, inside.map(begin).sort()[0], least);
        return nearWorkday(plan, gap(task, after) ? addWorkdays(plan, shiftDay(first, -1), -0) : first, -1);
      });
      const day = [last, ...limits].sort()[0];
      return day > end(task) ? workdays(plan, shiftDay(end(task), 1), day) : 0;
    }
    // The tasks that follow are worked out first. A list instead of calls inside calls, so a long chain fits.
    const begun = new Set();
    for (const task of tasks) {
      const path = [task];
      while (path.length) {
        const here = path.at(-1);
        const open = begun.has(here) ? [] : nextOf(here).flatMap(({ inside }) => inside.filter(other => !begun.has(other)));
        begun.add(here);
        if (open.length) path.push(...open);
        else {
          path.pop();
          if (!rooms.has(here.id)) rooms.set(here.id, roomOf(here));
        }
      }
    }
    const inOrderOfPlan = new Map(tasks.map(task => [task.id, rooms.get(task.id)]));
    for (const task of plan.tasks) {
      if (inOrderOfPlan.has(task.id) || !isOpen(task) || !end(task)) continue;
      inOrderOfPlan.set(task.id, Math.min(...links.leaves(task).map(other => inOrderOfPlan.get(other.id) ?? Infinity)));
    }
    return inOrderOfPlan;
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
  const KEYS = ['milestone', 'repeat', 'fields', 'waits', 'sprintId', 'effort', 'parent', 'goals'];
  const pick = patch => Object.fromEntries(KEYS.filter(key => Object.hasOwn(patch, key)).map(key => [key, patch[key]]));
  function tidy(task, plan) {
    put(task, 'milestone', task.milestone === true ? true : undefined);
    // A milestone is one day.
    if (task.milestone) {
      task.dueDate = end(task);
      task.startDate = '';
    }
    put(task, 'repeat', cleanRepeat(task.repeat, task));
    if (task.repeat && isParent(plan, task.id)) throw new Error('A task with subtasks cannot repeat. Let its subtasks repeat instead.');
    put(task, 'effort', cleanEffort(task.effort));
    put(task, 'parent', cleanParent(task.parent, plan, task.id));
    const goals = (task.goals || []).filter(id => plan.goals?.some(goal => goal.id === id));
    put(task, 'goals', goals.length ? goals : undefined);
    put(task, 'fields', cleanValues(task.fields, plan.fields));
    put(task, 'waits', cleanWaits(task.waits, plan, task.id));
    put(task, 'sprintId', plan.sprints?.some(sprint => sprint.id === task.sprintId) ? task.sprintId : undefined);
    return task;
  }
  // After a change: another date for a repeat, the next one when it is finished, and the tasks that wait.
  function afterChange(plan, before, task, today) {
    if (task.repeat && end(before) !== end(task) && task.repeat.day) task.repeat = { ...task.repeat, day: Number(end(task).slice(8)) };
    if (task.repeat && isOpen(before) && !isOpen(task)) {
      const next = nextTask(task, today, plan);
      delete task.repeat;
      plan.tasks.push(next);
    }
    if (hasLoop(plan)) throw new Error('These tasks would wait for each other.');
    return settle(plan, [...(task.waits || []), ...above(plan, task).flatMap(item => item.waits || []), task.id]);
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
    isDay,
    begin,
    end,
    isWorkday,
    holidayOn,
    workdays,
    setCalendar,
    childrenOf,
    isParent,
    leavesOf,
    insideOf,
    above,
    outline,
    rollUp,
    pick,
    tidy,
    afterChange
  });
});
