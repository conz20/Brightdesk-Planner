const test = require('node:test');
const assert = require('node:assert/strict');
const planner = require('../src/planner-service.js');
const work = require('../src/planner-work.js');
const templates = require('../src/planner-templates.js');

const now = new Date('2026-12-20T10:00:00.000Z');
const opts = { now };
const make = (...tasks) =>
  tasks.reduce(
    (plan, [id, startDate, dueDate, more]) => planner.addTask(plan, { title: id, startDate, dueDate, ...more }, { id, now }),
    planner.createPlan({ title: 'Plan' }, { id: 'p', bucketId: 'b', now })
  );
const dates = (plan, id) => {
  const task = plan.tasks.find(item => item.id === id);
  return [task.startDate, task.dueDate];
};

test('labels have a colour and can get a name of their own, which is searched too', () => {
  let plan = make(['a', '', '', { labels: ['red', 'blue'] }], ['b', '', '']);
  assert.equal(work.labelName(plan, 'red'), 'Red');
  plan = planner.renameLabel(plan, 'red', ' Urgent ');
  assert.equal(work.labelName(plan, 'red'), 'Urgent');
  assert.deepEqual(
    planner.filterTasks(plan, { query: 'urgent' }).map(task => task.id),
    ['a']
  );
  assert.deepEqual(
    planner.filterTasks(plan, { label: 'blue' }).map(task => task.id),
    ['a']
  );
  assert.equal(work.labelName(planner.renameLabel(plan, 'red', ''), 'red'), 'Red');
  assert.throws(() => planner.renameLabel(plan, 'nothing', 'x'), /not found/);
});

test('a finished task that repeats makes the next one', () => {
  let plan = make(['a', '2026-12-28', '2026-12-30', { repeat: { unit: 'week' } }]);
  plan = planner.addStep(plan, 'a', 'One', { id: 's', now });
  plan = planner.updateStep(plan, 'a', 's', { done: true }, opts);
  plan = planner.addComment(plan, 'a', 'Done well', opts);
  plan = planner.updateTask(plan, 'a', { progress: 'completed' }, opts);
  const [old, next] = plan.tasks;
  assert.equal(plan.tasks.length, 2);
  assert.equal(old.repeat, undefined);
  assert.deepEqual(
    [next.startDate, next.dueDate, next.progress, next.steps[0].done, next.comments, next.repeat.unit],
    ['2027-01-04', '2027-01-06', 'not-started', false, undefined, 'week']
  );
  assert.notEqual(next.id, 'a');
  // Saving the finished task again makes no second copy.
  assert.equal(planner.updateTask(plan, 'a', { title: 'x', progress: 'completed' }, opts).tasks.length, 2);
});

test('repeats follow the calendar', () => {
  assert.equal(work.nextDate('2027-01-31', { unit: 'month', day: 31 }), '2027-02-28');
  assert.equal(work.nextDate('2027-02-28', { unit: 'month', day: 31 }), '2027-03-31');
  assert.equal(work.nextDate('2028-02-29', { unit: 'year', day: 29 }), '2029-02-28');
  assert.equal(work.nextDate('2026-12-18', { unit: 'weekday' }), '2026-12-21');
  assert.equal(work.nextDate('2026-12-18', { unit: 'week', every: 2 }), '2027-01-01');
  // Far behind: the next one is not already over.
  const late = planner.updateTask(make(['a', '', '2026-11-30', { repeat: { unit: 'day', every: 3 } }]), 'a', { progress: 'completed' }, opts);
  assert.equal(late.tasks[1].dueDate, '2026-12-21');
  assert.throws(() => make(['a', '', '', { repeat: { unit: 'week' } }]), /needs a date/);
  assert.throws(() => make(['a', '', '2026-12-30', { repeat: { unit: 'week', every: 0 } }]), /1 to 99/);
  const moved = planner.updateTask(make(['a', '', '2026-12-30', { repeat: { unit: 'month' } }]), 'a', { dueDate: '2026-12-15' }, opts);
  assert.equal(moved.tasks[0].repeat.day, 15);
  assert.equal(work.repeatText({ unit: 'month', every: 3 }), 'Every 3 months');
});

test('a milestone is one day', () => {
  let plan = make(['a', '2026-12-28', '2026-12-30']);
  plan = planner.updateTask(plan, 'a', { milestone: true }, opts);
  assert.deepEqual([plan.tasks[0].milestone, ...dates(plan, 'a')], [true, '', '2026-12-30']);
  plan = planner.updateTask(plan, 'a', { milestone: false }, opts);
  assert.equal('milestone' in plan.tasks[0], false);
});

test('a plan can have fields of its own', () => {
  let plan = make(['a', '', '']);
  plan = planner.addField(plan, { id: 'cost', name: 'Cost', type: 'number' });
  plan = planner.addField(plan, {
    id: 'size',
    name: 'Size',
    type: 'choice',
    options: ['S', 'M', 'M', ' ']
  });
  plan = planner.addField(plan, { id: 'ok', name: 'Approved', type: 'yes' });
  assert.deepEqual(plan.fields[1].options, ['S', 'M']);
  plan = planner.updateTask(plan, 'a', { fields: { cost: '12.5', size: 'M', ok: true, other: 'x' } }, opts);
  assert.deepEqual(plan.tasks[0].fields, { cost: 12.5, size: 'M', ok: true });
  assert.equal(work.fieldText(plan.fields[2], true), 'Yes');
  assert.throws(() => planner.updateTask(plan, 'a', { fields: { cost: 'many' } }, opts), /number/);
  assert.throws(() => planner.addField(plan, { name: 'cost', type: 'text' }), /already exists/);
  assert.throws(() => planner.addField(plan, { name: 'x', type: 'choice', options: [] }), /at least one choice/);
  plan = planner.updateField(plan, 'size', { options: ['S', 'L'] });
  assert.deepEqual(plan.tasks[0].fields, { cost: 12.5, ok: true }, 'a choice that is gone is taken out');
  plan = planner.deleteField(planner.deleteField(plan, 'cost'), 'ok');
  assert.equal(plan.tasks[0].fields, undefined);
});

test('a task that waits begins after the one before it, and moves along', () => {
  let plan = make(['a', '2027-01-04', '2027-01-06'], ['b', '2027-01-05', '2027-01-08'], ['c', '', '2027-01-09'], ['m', '', '2027-01-09', { milestone: true }]);
  plan = planner.updateTask(plan, 'b', { waits: ['a'] }, opts);
  assert.deepEqual(dates(plan, 'b'), ['2027-01-07', '2027-01-10']);
  plan = planner.updateTask(plan, 'c', { waits: ['b', 'b', 'nobody'] }, opts);
  assert.deepEqual(plan.tasks[2].waits, ['b']);
  plan = planner.updateTask(plan, 'm', { waits: ['c'] }, opts);
  assert.deepEqual([dates(plan, 'c')[1], dates(plan, 'm')[1]], ['2027-01-11', '2027-01-11']);
  plan = planner.updateTask(plan, 'a', { startDate: '2027-01-11', dueDate: '2027-01-13' }, opts);
  assert.deepEqual([dates(plan, 'b'), dates(plan, 'c')[1], dates(plan, 'm')[1]], [['2027-01-14', '2027-01-17'], '2027-01-18', '2027-01-18']);
  // Moving the first one back leaves the others, and a waiting task cannot go before it.
  plan = planner.updateTask(plan, 'a', { startDate: '2027-01-04', dueDate: '2027-01-06' }, opts);
  assert.deepEqual(dates(plan, 'b'), ['2027-01-14', '2027-01-17']);
  plan = planner.updateTask(plan, 'b', { startDate: '2027-01-01', dueDate: '2027-01-02' }, opts);
  assert.deepEqual(dates(plan, 'b'), ['2027-01-07', '2027-01-08']);
  for (const [id, waits] of [
    ['a', ['m']],
    ['a', ['a']]
  ])
    assert.throws(() => planner.updateTask(plan, id, { waits }, opts), /wait for each other/);
  assert.deepEqual(
    work.waitsFor(plan, plan.tasks[1]).map(task => task.id),
    ['a']
  );
  assert.equal(planner.deleteTask(plan, 'a', opts).tasks[0].waits, undefined);
});

test('the critical path holds the tasks that cannot be late', () => {
  let plan = make(
    ['a', '2027-01-04', '2027-01-06'],
    ['b', '2027-01-07', '2027-01-12'],
    ['side', '2027-01-07', '2027-01-08'],
    ['end', '', '2027-01-13', { milestone: true }],
    ['none', '', '']
  );
  for (const [id, waits] of [
    ['b', ['a']],
    ['side', ['a']],
    ['end', ['b', 'side']]
  ])
    plan = planner.updateTask(plan, id, { waits }, opts);
  assert.deepEqual(
    [...work.slackOf(plan)],
    [
      ['a', 1],
      ['b', 1],
      ['side', 5],
      ['end', 0]
    ]
  );
  plan = planner.updateTask(plan, 'end', { dueDate: '2027-01-12' }, opts);
  assert.deepEqual(
    [...work.slackOf(plan)],
    [
      ['a', 0],
      ['b', 0],
      ['side', 4],
      ['end', 0]
    ]
  );
  plan = planner.updateTask(plan, 'a', { progress: 'completed' }, opts);
  assert.equal(work.slackOf(plan).has('a'), false);
});

test('sprints follow each other, and unfinished work goes along', () => {
  let plan = make(['a', '', ''], ['b', '', '', { progress: 'completed' }]);
  const first = work.suggestSprint(plan, '2026-12-20');
  assert.deepEqual(first, {
    name: 'Sprint 1',
    start: '2026-12-21',
    end: '2027-01-03'
  });
  plan = planner.addSprint(plan, { id: 's1', ...first });
  const second = work.suggestSprint(plan, '2026-12-20');
  assert.deepEqual(second, {
    name: 'Sprint 2',
    start: '2027-01-04',
    end: '2027-01-17'
  });
  plan = planner.addSprint(plan, { id: 's2', ...second });
  for (const id of ['a', 'b']) plan = planner.updateTask(plan, id, { sprintId: 's1' }, opts);
  plan = planner.carryOver(plan, 's1');
  assert.deepEqual(
    plan.tasks.map(task => task.sprintId),
    ['s2', 's1']
  );
  assert.equal(planner.carryOver(plan, 's2').tasks[0].sprintId, undefined);
  assert.equal(planner.deleteSprint(plan, 's2').tasks[0].sprintId, undefined);
  assert.throws(
    () =>
      planner.addSprint(plan, {
        name: 'x',
        start: '2027-01-04',
        end: '2027-01-01'
      }),
    /before it begins/
  );
});

test('every ready-made plan begins on the chosen day and keeps its order', () => {
  assert.ok(templates.LIST.length >= 8);
  for (const { id, name } of templates.LIST) {
    const plan = templates.build(templates.ready(id), {
      title: name,
      start: '2027-02-01',
      now
    });
    const all = plan.tasks
      .flatMap(task => [task.startDate, task.dueDate])
      .filter(Boolean)
      .sort();
    if (all.length) assert.equal(all[0] >= '2027-02-01', true, id);
    // Saving every task once changes no date: nothing begins too early.
    const saved = plan.tasks.reduce((next, task) => planner.updateTask(next, task.id, {}, opts), plan);
    assert.deepEqual(
      saved.tasks.map(task => [task.startDate, task.dueDate]),
      plan.tasks.map(task => [task.startDate, task.dueDate]),
      id
    );
    for (const task of plan.tasks) {
      assert.ok(plan.buckets.some(bucket => bucket.id === task.bucketId));
      for (const other of task.waits || [])
        assert.ok(
          plan.tasks.some(item => item.id === other),
          id
        );
      for (const label of task.labels) assert.ok(work.LABELS.some(([known]) => known === label));
    }
  }
});

test('a plan of your own becomes a template without its comments, files and progress', () => {
  let plan = make(['a', '2026-12-28', '2026-12-30', { progress: 'completed' }], ['b', '', '2027-01-02']);
  plan = planner.updateTask(plan, 'b', { waits: ['a'] }, opts);
  plan = planner.addComment(plan, 'a', 'Hello', opts);
  plan = planner.addFiles(plan, 'a', [{ id: 'f', name: 'x' }], opts);
  const next = templates.build(plan, {
    title: 'Again',
    start: '2027-03-01',
    now
  });
  const [a, b] = next.tasks;
  assert.deepEqual(
    [a.startDate, a.dueDate, b.dueDate, a.progress, a.comments, a.files, b.waits],
    ['2027-03-01', '2027-03-03', '2027-03-06', 'not-started', undefined, undefined, [a.id]]
  );
  assert.notEqual(next.id, plan.id);
});
