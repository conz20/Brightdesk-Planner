'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const views = require('../src/planner-views.js');

const today = '2026-12-18';
const plan = {
  buckets: [
    { id: 'a', name: 'To do' },
    { id: 'b', name: 'Waiting' }
  ],
  tasks: [
    {
      id: '1',
      bucketId: 'a',
      progress: 'not-started',
      priority: 'high',
      dueDate: '2026-12-10',
      assignedTo: 'Amara'
    },
    {
      id: '2',
      bucketId: 'a',
      progress: 'in-progress',
      priority: 'normal',
      dueDate: '2026-12-18',
      assignedTo: 'Amara'
    },
    {
      id: '3',
      bucketId: 'b',
      progress: 'completed',
      priority: 'normal',
      dueDate: '2026-12-01',
      assignedTo: 'Bruno'
    },
    {
      id: '4',
      bucketId: 'b',
      progress: 'not-started',
      priority: 'low',
      dueDate: null,
      assignedTo: ''
    }
  ]
};

test('late tasks are counted as late, and finished ones never are', () => {
  assert.deepEqual(views.countProgress(plan.tasks, today), {
    'not-started': 1,
    'in-progress': 1,
    late: 1,
    completed: 1
  });
});

test('tasks are counted for each bucket, priority and person', () => {
  const charts = views.chartData(plan, today);
  const totals = rows => rows.map(row => [row.name, row.total]);
  assert.deepEqual(totals(charts.buckets), [
    ['To do', 2],
    ['Waiting', 2]
  ]);
  assert.deepEqual(totals(charts.priorities), [
    ['High', 1],
    ['Normal', 2],
    ['Low', 1]
  ]);
  assert.deepEqual(totals(charts.people), [
    ['Amara', 2],
    ['Bruno', 1],
    ['Unassigned', 1]
  ]);
  assert.equal(charts.left, 3);
});

test('a month is laid out in whole weeks from Monday', () => {
  const weeks = views.monthWeeks(2026, 11);
  assert.equal(weeks.length, 5);
  assert.deepEqual(weeks[0][0], { date: '2026-11-30', inMonth: false });
  assert.deepEqual(weeks[0][1], { date: '2026-12-01', inMonth: true });
  assert.equal(weeks[4][6].date, '2027-01-03');
});

test('the schedule puts tasks on their day and keeps undated ones aside', () => {
  const { byDay, unscheduled } = views.schedule(plan.tasks);
  assert.deepEqual(
    byDay.get('2026-12-18').map(task => task.id),
    ['2']
  );
  assert.deepEqual(
    unscheduled.map(task => task.id),
    ['4']
  );
});
