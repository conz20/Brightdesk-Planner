'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/planner-service.js');
const work = require('../src/planner-work.js');

const now = '2026-12-20T10:00:00.000Z';
const opts = { now, today: '2026-12-20' };
// Every entry: id, start, due, and anything else.
function planOf(entries, more = {}) {
  let plan = {
    ...service.createPlan({ title: 'House' }, { id: 'plan', bucketId: 'b', now }),
    ...more
  };
  for (const [id, startDate, dueDate, rest] of entries) plan = service.addTask(plan, { title: id, startDate, dueDate, ...rest }, { id, now });
  return plan;
}
const get = (plan, id) => plan.tasks.find(task => task.id === id);
const dates = (plan, id) => [get(plan, id).startDate, get(plan, id).dueDate];

/* ---------- subtasks ---------- */
test('a task with subtasks takes its dates, progress and hours from them', () => {
  let plan = planOf([
    ['walls', '', ''],
    ['bricks', '2026-12-01', '2026-12-04', { parent: 'walls', effort: 8 }],
    ['paint', '2026-12-07', '2026-12-09', { parent: 'walls', effort: '4.5' }]
  ]);
  assert.deepEqual(dates(plan, 'walls'), ['2026-12-01', '2026-12-09']);
  assert.equal(get(plan, 'walls').effort, 12.5);
  plan = service.updateTask(plan, 'bricks', { progress: 'completed' }, opts);
  assert.equal(get(plan, 'walls').progress, 'in-progress');
  plan = service.updateTask(plan, 'walls', { progress: 'completed' }, opts);
  assert.equal(get(plan, 'paint').progress, 'completed');
  plan = service.updateTask(plan, 'paint', { progress: 'not-started' }, opts);
  assert.equal(get(plan, 'walls').progress, 'in-progress');
});

test('moving a task takes its subtasks along, but it cannot be stretched by itself', () => {
  const plan = planOf([
    ['walls', '', ''],
    ['bricks', '2026-12-01', '2026-12-04', { parent: 'walls' }],
    ['paint', '2026-12-07', '2026-12-09', { parent: 'walls' }]
  ]);
  const moved = service.updateTask(plan, 'walls', { startDate: '2026-12-03', dueDate: '2026-12-11' }, opts);
  assert.deepEqual(dates(moved, 'bricks'), ['2026-12-03', '2026-12-06']);
  assert.deepEqual(dates(moved, 'walls'), ['2026-12-03', '2026-12-11']);
  assert.throws(() => service.updateTask(plan, 'walls', { startDate: '2026-12-01', dueDate: '2026-12-20' }, opts), /subtasks/);
  assert.equal(
    get(service.updateTask(plan, 'walls', { title: 'The walls', startDate: '2026-12-01', dueDate: '2026-12-09' }, opts), 'walls').title,
    'The walls'
  );
});

test('a task is never inside itself, and deleting it keeps its subtasks', () => {
  const plan = planOf([
    ['house', '', ''],
    ['walls', '', '', { parent: 'house' }],
    ['paint', '', '', { parent: 'walls' }]
  ]);
  assert.throws(() => service.updateTask(plan, 'house', { parent: 'paint' }, opts), /inside itself/);
  assert.throws(() => service.updateTask(plan, 'house', { parent: 'house' }, opts), /inside itself/);
  assert.equal(get(service.deleteTask(plan, 'walls', opts), 'paint').parent, 'house');
  assert.equal(get(service.deleteTask(service.deleteTask(plan, 'walls', opts), 'house', opts), 'paint').parent, undefined);
  assert.deepEqual(
    work.outline(plan).map(({ task, depth }) => [task.id, depth]),
    [
      ['house', 0],
      ['walls', 1],
      ['paint', 2]
    ]
  );
});

test('waiting works through subtasks without going round in circles', () => {
  let plan = planOf([
    ['walls', '', ''],
    ['bricks', '2026-12-01', '2026-12-04', { parent: 'walls' }],
    ['paint', '2026-12-05', '2026-12-09', { parent: 'walls', waits: ['bricks'] }],
    ['roof', '2026-12-10', '2026-12-12', { waits: ['walls'] }]
  ]);
  plan = service.updateTask(plan, 'bricks', { dueDate: '2026-12-06' }, opts);
  assert.deepEqual(dates(plan, 'paint'), ['2026-12-07', '2026-12-11']);
  assert.deepEqual(dates(plan, 'walls'), ['2026-12-01', '2026-12-11']);
  assert.deepEqual(dates(plan, 'roof'), ['2026-12-12', '2026-12-14']);
  assert.throws(() => service.updateTask(plan, 'bricks', { waits: ['walls'] }, opts), /wait for each other/);
  assert.throws(() => service.updateTask(plan, 'walls', { waits: ['bricks'] }, opts), /wait for each other/);
  assert.throws(() => service.updateTask(plan, 'bricks', { waits: ['roof'] }, opts), /wait for each other/);
  assert.throws(() => service.updateTask(plan, 'roof', { parent: 'walls' }, opts), /wait for each other/);
});

test('a group that waits moves as a whole, and the critical path goes through it', () => {
  let plan = planOf([
    ['dig', '2026-12-01', '2026-12-02'],
    ['walls', '', ''],
    ['bricks', '2026-12-03', '2026-12-04', { parent: 'walls' }],
    ['paint', '2026-12-05', '2026-12-09', { parent: 'walls' }]
  ]);
  plan = service.updateTask(plan, 'walls', { waits: ['dig'] }, opts);
  assert.equal(work.slackOf(plan).get('dig'), 0);
  assert.equal(work.slackOf(plan).get('bricks'), 5);
  plan = service.updateTask(plan, 'dig', { dueDate: '2026-12-05' }, opts);
  assert.deepEqual(
    [dates(plan, 'bricks'), dates(plan, 'paint')],
    [
      ['2026-12-06', '2026-12-07'],
      ['2026-12-08', '2026-12-12']
    ]
  );
});

test('a task with subtasks does not repeat', () => {
  const plan = planOf([
    ['walls', '', ''],
    ['bricks', '2026-12-01', '2026-12-04', { parent: 'walls' }]
  ]);
  assert.throws(() => service.updateTask(plan, 'walls', { repeat: { unit: 'week' } }, opts), /subtasks/);
});

/* ---------- working days and holidays ---------- */
const week = {
  days: [1, 2, 3, 4, 5],
  holidays: [{ name: 'Christmas', start: '2026-12-25', end: '2026-12-28' }]
};
test('tasks that move by themselves skip weekends and holidays and keep their length', () => {
  let plan = service.setCalendar(
    planOf([
      ['dig', '2026-12-21', '2026-12-22'],
      ['walls', '2026-12-23', '2026-12-24', { waits: ['dig'] }]
    ]),
    week,
    opts
  );
  plan = service.updateTask(plan, 'dig', { dueDate: '2026-12-24' }, opts);
  assert.deepEqual(dates(plan, 'walls'), ['2026-12-29', '2026-12-30']);
  plan = service.updateTask(plan, 'dig', { dueDate: '2026-12-31' }, opts);
  assert.deepEqual(dates(plan, 'walls'), ['2027-01-01', '2027-01-04']);
});

test('holidays can come every year, also over New Year', () => {
  const plan = service.setCalendar(
    planOf([]),
    {
      days: [1, 2, 3, 4, 5, 6, 0],
      holidays: [
        {
          name: 'Summer',
          start: '2026-12-24',
          end: '2027-01-02',
          isYearly: true
        }
      ]
    },
    opts
  );
  const free = day => !work.isWorkday(plan, day);
  assert.deepEqual(['2028-12-30', '2029-01-02', '2029-01-03'].map(free), [true, true, false]);
  assert.equal(work.workdays(plan, '2026-12-20', '2027-01-05'), 7);
  assert.throws(() => service.setCalendar(plan, { days: [], holidays: [] }, opts), /at least one/);
  assert.throws(
    () =>
      service.setCalendar(
        plan,
        {
          days: [1],
          holidays: [{ name: 'x', start: '2026-12-24', end: '2026-12-01' }]
        },
        opts
      ),
    /before it begins/
  );
  assert.equal(service.setCalendar(plan, { days: [0, 1, 2, 3, 4, 5, 6], holidays: [] }, opts).calendar, undefined);
});

test('lateness is counted in working days', () => {
  const plan = service.setCalendar(
    planOf([
      ['a', '2026-12-17', '2026-12-18'],
      ['b', '2026-12-21', '2026-12-22']
    ]),
    week,
    opts
  );
  assert.equal(work.slackOf(plan).get('a'), 2);
});

test('every weekday follows the working days of the plan', () => {
  let plan = service.setCalendar(planOf([['bins', '', '2026-12-24']]), week, opts);
  plan = service.updateTask(plan, 'bins', { repeat: { unit: 'weekday' } }, opts);
  plan = service.updateTask(plan, 'bins', { progress: 'completed' }, opts);
  assert.equal(plan.tasks.at(-1).dueDate, '2026-12-29');
});

/* ---------- several tasks at once ---------- */
test('several tasks are changed together, or none', () => {
  const plan = planOf([
    ['a', '2026-12-01', '2026-12-02', { labels: ['red'] }],
    ['b', '', '2026-12-05'],
    ['c', '', '']
  ]);
  const next = service.updateTasks(plan, ['a', 'b'], { priority: 'high', shift: 3, addLabel: 'blue', removeLabel: 'red' }, opts);
  assert.deepEqual(
    [dates(next, 'a'), dates(next, 'b')],
    [
      ['2026-12-04', '2026-12-05'],
      ['', '2026-12-08']
    ]
  );
  assert.deepEqual([get(next, 'a').labels, get(next, 'b').labels], [['blue'], ['blue']]);
  assert.deepEqual(
    next.tasks.map(task => task.priority),
    ['high', 'high', 'normal']
  );
  assert.throws(() => service.updateTasks(plan, ['b', 'c'], { startDate: '2026-12-09' }, opts), /b: .*start/);
  assert.deepEqual(
    service.deleteTasks(plan, ['a', 'c'], opts).tasks.map(task => task.id),
    ['b']
  );
});

test('subtasks that are chosen together with their task move once', () => {
  const plan = planOf([
    ['walls', '', ''],
    ['bricks', '2026-12-01', '2026-12-04', { parent: 'walls' }]
  ]);
  assert.deepEqual(dates(service.updateTasks(plan, ['walls', 'bricks'], { shift: 2 }, opts), 'bricks'), ['2026-12-03', '2026-12-06']);
});

/* ---------- history ---------- */
test('changes are kept, also when another task caused them, and can be taken back', () => {
  let plan = planOf([
    ['dig', '2026-12-01', '2026-12-02'],
    ['walls', '2026-12-03', '2026-12-04', { waits: ['dig'] }]
  ]);
  plan = service.updateTask(plan, 'dig', { title: 'Dig deep', dueDate: '2026-12-03' }, { ...opts, now: '2026-12-21T10:00:00.000Z' });
  assert.deepEqual(
    get(plan, 'dig').history.map(entry => entry.was),
    [{ title: 'dig', dueDate: '2026-12-02' }]
  );
  assert.deepEqual(
    get(plan, 'walls').history.map(entry => entry.was),
    [{ startDate: '2026-12-03', dueDate: '2026-12-04' }]
  );
  assert.equal(get(service.updateTask(plan, 'dig', { title: 'Dig deep' }, opts), 'dig').history.length, 1);
  const back = service.restoreVersion(plan, 'dig', 0, opts);
  assert.deepEqual([get(back, 'dig').title, get(back, 'dig').dueDate], ['dig', '2026-12-02']);
  assert.equal(get(back, 'dig').history.length, 2);
});

test('the day a task was finished is kept until it is opened again', () => {
  let plan = planOf([['a', '', '']]);
  plan = service.updateTask(plan, 'a', { progress: 'completed' }, opts);
  assert.equal(get(plan, 'a').doneAt, '2026-12-20');
  plan = service.updateTask(plan, 'a', { title: 'b' }, { now, today: '2026-12-22' });
  assert.equal(get(plan, 'a').doneAt, '2026-12-20');
  assert.equal(get(service.updateTask(plan, 'a', { progress: 'in-progress' }, opts), 'a').doneAt, undefined);
});

test('effort is a number of hours', () => {
  assert.throws(() => planOf([['a', '', '', { effort: 'much' }]]), /hours/);
  assert.throws(() => planOf([['a', '', '', { effort: -1 }]]), /hours/);
  assert.equal(get(planOf([['a', '', '', { effort: '' }]]), 'a').effort, undefined);
});
