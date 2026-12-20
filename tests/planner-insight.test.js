'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/planner-service.js');
const insight = require('../src/planner-insight.js');
const templates = require('../src/planner-templates.js');

const now = '2026-12-07T10:00:00.000Z';
const today = '2026-12-10';
function planOf(entries, more = {}) {
  let plan = {
    ...service.createPlan({ title: 'House' }, { id: 'plan', bucketId: 'b', now }),
    ...more
  };
  for (const [id, startDate, dueDate, rest] of entries) plan = service.addTask(plan, { title: id, startDate, dueDate, ...rest }, { id, now });
  return plan;
}
const done = (plan, id, day) => service.updateTask(plan, id, { progress: 'completed' }, { now, today: day });

/* ---------- goals ---------- */
test('goals count the tasks that work towards them', () => {
  let plan = insight.addGoal(planOf([]), { name: 'Move in', due: '2026-12-24' }, 'g');
  plan = service.addTask(plan, { title: 'Walls', goals: ['g', 'gone'], dueDate: '2026-12-08' }, { id: 'w', now });
  plan = service.addTask(plan, { title: 'Roof', goals: ['g'] }, { id: 'r', now });
  plan = done(plan, 'r', today);
  assert.deepEqual(plan.tasks[0].goals, ['g']);
  assert.deepEqual(insight.goalCount(plan, 'g', today), {
    done: 1,
    all: 2,
    late: 1,
    part: 0.5
  });
  assert.throws(() => insight.addGoal(plan, { name: ' ' }), /name/);
  assert.equal(insight.updateGoal(plan, 'g', { state: 'at-risk' }).goals[0].state, 'at-risk');
  assert.throws(() => insight.updateGoal(plan, 'g', { state: 'nice' }), /state/);
  const without = insight.deleteGoal(plan, 'g');
  assert.deepEqual([without.goals, without.tasks[0].goals], [[], undefined]);
});

/* ---------- people and their work ---------- */
test('work is spread over the working days of a task and shared by its people', () => {
  const plan = planOf([
    ['a', '2026-12-07', '2026-12-11', { effort: 20, assignedTo: 'Ann' }],
    ['b', '2026-12-10', '2026-12-15', { effort: 40, assignedTo: 'Ann, Ben' }],
    ['c', '', '', { effort: 5, assignedTo: 'Ben' }],
    ['d', '2026-12-07', '2026-12-08', { assignedTo: 'Cas' }]
  ]);
  const { weeks, people } = insight.workload([plan], '2026-12-09', 2);
  assert.deepEqual(weeks, ['2026-12-07', '2026-12-14']);
  const [ann, ben, cas] = people;
  assert.deepEqual(
    ann.weeks.map(week => [week.hours, week.room]),
    [
      [30, 40],
      [10, 40]
    ]
  );
  assert.deepEqual([ben.name, ben.undated, ben.weeks[0].hours], ['Ben', 5, 10]);
  assert.deepEqual([cas.name, cas.weeks[0].hours, cas.withoutEffort], ['Cas', 0, 1]);
  const short = insight.setCapacity(plan, 'Ann', 4);
  assert.equal(insight.workload([short], '2026-12-09', 1).people[0].weeks[0].room, 20);
  assert.throws(() => insight.setCapacity(plan, 'Ann', 30), /24/);
});

test('holidays leave less room, and finished or grouped work is not counted twice', () => {
  let plan = planOf([
    ['top', '', '', { assignedTo: 'Ann' }],
    ['a', '2026-12-07', '2026-12-08', { effort: 8, assignedTo: 'Ann', parent: 'top' }],
    ['b', '2026-12-07', '2026-12-08', { effort: 8, assignedTo: 'Ann', parent: 'top' }]
  ]);
  plan = done(plan, 'b', today);
  plan = service.setCalendar(plan, {
    days: [1, 2, 3, 4, 5],
    holidays: [{ name: 'Fair', start: '2026-12-08', end: '2026-12-08' }]
  });
  const [ann] = insight.workload([plan], today, 1).people;
  assert.deepEqual([ann.weeks[0].hours, ann.weeks[0].room], [8, 32]);
});

/* ---------- baselines ---------- */
test('a baseline shows what changed since', () => {
  let plan = planOf([
    ['a', '2026-12-07', '2026-12-08'],
    ['b', '2026-12-09', '2026-12-10', { waits: ['a'] }],
    ['c', '', '2026-12-11']
  ]);
  plan = insight.keepBaseline(plan, 'First plan', now, 'base');
  plan = service.updateTask(plan, 'a', { dueDate: '2026-12-10' }, { now });
  plan = service.deleteTask(plan, 'c', { now });
  plan = service.addTask(plan, { title: 'd' }, { id: 'd', now });
  const rows = insight.compare(plan, 'base');
  assert.deepEqual(
    rows.map(row => [row.title, row.kind, row.days]),
    [
      ['a', 'later', 2],
      ['b', 'later', 2],
      ['d', 'new', 0],
      ['c', 'gone', 0]
    ]
  );
  assert.deepEqual([rows[1].was.start, rows[1].now.start], ['2026-12-09', '2026-12-11']);
  assert.equal(insight.deleteBaseline(plan, 'base').baselines.length, 0);
  for (let turn = 0; turn < 9; turn += 1) plan = insight.keepBaseline(plan, `B${turn}`, now);
  assert.throws(() => insight.keepBaseline(plan, 'more', now), /10/);
});

/* ---------- burndown ---------- */
test('the burndown counts what is left at the end of each day', () => {
  let plan = planOf([
    ['a', '2026-12-07', '2026-12-08', { effort: 6 }],
    ['b', '2026-12-07', '2026-12-11', { effort: 2 }],
    ['c', '', '2026-12-11']
  ]);
  plan = service.addTask(plan, { title: 'late idea' }, { id: 'd', now: '2026-12-09T10:00:00.000Z' });
  plan = done(plan, 'a', '2026-12-08');
  const chart = insight.burndown(plan, { today });
  assert.deepEqual(
    chart.days.map(day => [day.date.slice(8), day.left]),
    [
      ['07', 3],
      ['08', 2],
      ['09', 3],
      ['10', 3],
      ['11', null]
    ]
  );
  assert.deepEqual([chart.days[0].ideal, chart.days.at(-1).ideal], [3, 0]);
  assert.deepEqual(
    insight.burndown(plan, { today, unit: 'hours' }).days.map(day => day.left),
    [8, 2, 2, 2, null]
  );
});

test('a burndown of one sprint keeps to its days', () => {
  let plan = service.addSprint(
    planOf([
      ['a', '', ''],
      ['b', '', '']
    ]),
    { id: 's', name: 'One', start: '2026-12-08', end: '2026-12-11' }
  );
  plan = service.updateTask(plan, 'a', { sprintId: 's' }, { now });
  const { days } = insight.burndown(plan, { today, sprintId: 's' });
  assert.deepEqual(
    days.map(day => day.left),
    [1, 1, 1, null]
  );
  assert.equal(insight.burndown(planOf([]), { today }).days.length, 0);
});

/* ---------- colour rules ---------- */
test('the first rule that fits gives a task its colour', () => {
  let plan = planOf([
    ['Order bricks', '', '2026-12-08', { assignedTo: 'Ann', labels: ['red'] }],
    ['Paint', '', '2026-12-12', { priority: 'high' }],
    ['Roof', '', '']
  ]);
  plan = service.addField(plan, { id: 'cost', name: 'Cost', type: 'number' });
  plan = service.updateTask(plan, 'Roof', { fields: { cost: 900 } }, { now });
  const colours = rules => insight.setRules(plan, rules).tasks.map(task => insight.colourOf(insight.setRules(plan, rules), task, today));
  assert.deepEqual(
    colours([
      { field: 'due', is: 'late', colour: 'red' },
      { field: 'person', is: 'is', value: 'ann', colour: 'blue' },
      { field: 'own:cost', is: 'over', value: '500', colour: 'green' }
    ]),
    ['red', '', 'green']
  );
  assert.deepEqual(colours([{ field: 'due', is: 'within', value: 3, colour: 'teal' }]), ['', 'teal', '']);
  assert.deepEqual(
    colours([
      { field: 'title', is: 'contains', value: 'BRICK', colour: 'pink' },
      { field: 'person', is: 'empty', colour: 'grey' }
    ]),
    ['pink', 'grey', 'grey']
  );
  assert.deepEqual(
    colours([
      { field: 'label', is: 'is', value: 'red', colour: 'sky' },
      { field: 'priority', is: 'not', value: 'normal', colour: 'lime' }
    ]),
    ['sky', 'lime', '']
  );
  assert.throws(() => insight.setRules(plan, [{ field: 'title', is: 'contains', value: '', colour: 'red' }]), /value/);
  assert.equal(
    insight.colourOf(service.deleteField(insight.setRules(plan, [{ field: 'own:cost', is: 'over', value: 1, colour: 'red' }]), 'cost'), plan.tasks[2], today),
    ''
  );
});

/* ---------- portfolios ---------- */
test('plans in a portfolio are summed up beside each other', () => {
  let one = planOf([
    ['a', '2026-12-07', '2026-12-08', { effort: 4 }],
    ['b', '2026-12-09', '2026-12-20', { effort: 6 }]
  ]);
  one = done(one, 'a', '2026-12-08');
  const two = {
    ...planOf([['c', '', '2026-12-09']]),
    id: 'two',
    title: 'Garden'
  };
  const three = { ...planOf([]), id: 'three' };
  let plans = insight.setPortfolio([one, two, three], 'Home', ['plan', 'two']);
  assert.deepEqual(insight.portfolios(plans), ['Home']);
  assert.deepEqual(
    insight.inPortfolio(plans, 'Home').map(plan => plan.id),
    ['plan', 'two']
  );
  const sum = insight.summary(plans[0], today);
  assert.deepEqual([sum.done, sum.all, sum.begin, sum.end, sum.hours, sum.hoursLeft, sum.state], [1, 2, '2026-12-07', '2026-12-20', 10, 6, 'on-track']);
  assert.equal(insight.summary(plans[1], today).state, 'late');
  assert.equal(insight.summary(three, today).state, 'empty');
  plans = insight.setPortfolio(plans, 'House and garden', ['two'], 'Home');
  assert.deepEqual([insight.portfolios(plans), insight.inPortfolio(plans, 'House and garden').length], [['House and garden'], 1]);
  assert.throws(() => insight.setPortfolio(insight.setPortfolio(plans, 'Other', ['plan']), 'Other', ['two'], 'House and garden'), /already/);
  assert.deepEqual(insight.portfolios(insight.setPortfolio(plans, '', [], 'House and garden')), []);
});

/* ---------- templates ---------- */
test('a plan made from a template keeps groups and goals, and starts without a past', () => {
  let plan = insight.addGoal(planOf([['top', '', '']]), { name: 'Move in', due: '2026-12-24' }, 'g');
  plan = service.addTask(
    plan,
    {
      title: 'a',
      startDate: '2026-12-07',
      dueDate: '2026-12-08',
      parent: 'top',
      goals: ['g'],
      effort: 3
    },
    { id: 'a', now }
  );
  plan = insight.keepBaseline(done(plan, 'a', today), 'x', now);
  plan = insight.setPortfolio([insight.setRules(plan, [{ field: 'due', is: 'late', colour: 'red' }])], 'Home', ['plan'])[0];
  const next = templates.build(plan, { title: 'Again', start: '2027-01-04' });
  const [top, a] = next.tasks;
  assert.equal(a.parent, top.id);
  assert.deepEqual(a.goals, [next.goals[0].id]);
  assert.equal(next.goals[0].due, '2027-01-21');
  assert.deepEqual(
    [a.history, a.doneAt, next.baselines, next.portfolios, a.effort, next.colourRules.length],
    [undefined, undefined, undefined, undefined, 3, 1]
  );
});
