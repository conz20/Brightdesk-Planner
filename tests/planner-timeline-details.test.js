'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/planner-service.js');
const timeline = require('../src/planner-timeline.js');

function plan() {
  let next = service.createPlan({ title: 'Garden' }, { id: 'p', bucketId: 'b' });
  next = service.addTask(next, { title: 'Dig', startDate: '2026-12-21', dueDate: '2026-12-23' }, { id: 'dig' });
  next = service.addTask(next, { title: 'Plant', dueDate: '2026-12-28' }, { id: 'plant' });
  next = service.addTask(next, { title: 'Order seeds', startDate: '2026-12-20' }, { id: 'seeds' });
  return service.addTask(next, { title: 'Some day' }, { id: 'some' });
}
const task = (from, id) => from.tasks.find(item => item.id === id);

test('a task can have a start date, and it cannot start after it is due', () => {
  assert.equal(task(plan(), 'dig').startDate, '2026-12-21');
  assert.equal(task(plan(), 'plant').startDate, '');
  assert.throws(() => service.updateTask(plan(), 'dig', { startDate: '2026-12-24' }), /start/i);
  assert.throws(() => service.updateTask(plan(), 'dig', { startDate: 'soon' }), /valid/i);
});

test('moving a task to another due day keeps its length', () => {
  const moved = service.moveTask(plan(), 'dig', '2027-01-02');
  assert.deepEqual([task(moved, 'dig').startDate, task(moved, 'dig').dueDate], ['2026-12-31', '2027-01-02']);
  const plain = service.moveTask(plan(), 'plant', '2027-01-02');
  assert.deepEqual([task(plain, 'plant').startDate, task(plain, 'plant').dueDate], ['', '2027-01-02']);
  assert.deepEqual([task(service.moveTask(plan(), 'dig', ''), 'dig').startDate, task(service.moveTask(plan(), 'dig', ''), 'dig').dueDate], ['', '']);
});

test('a checklist keeps its order, its ticks and the task around it', () => {
  let next = service.addStep(plan(), 'dig', '  Find the spade ', { id: 's1' });
  next = service.addStep(next, 'dig', 'Mark the bed', { id: 's2' });
  next = service.updateStep(next, 'dig', 's2', { done: true });
  next = service.moveStep(next, 'dig', 's2', -1);
  next = service.updateTask(next, 'dig', { title: 'Dig the bed' });
  assert.deepEqual(task(next, 'dig').steps, [
    { id: 's2', text: 'Mark the bed', done: true },
    { id: 's1', text: 'Find the spade', done: false }
  ]);
  assert.deepEqual(service.stepCount(task(next, 'dig')), { done: 1, all: 2 });
  assert.equal(task(service.removeStep(next, 'dig', 's1'), 'dig').steps.length, 1);
  assert.throws(() => service.addStep(next, 'dig', '  '), /Write/);
});

test('comments and files belong to a task', () => {
  let next = service.addComment(plan(), 'dig', 'Ground is frozen', {
    id: 'c',
    now: new Date('2026-12-20T00:00:00Z')
  });
  next = service.addFiles(next, 'dig', [{ id: 'f', name: 'bed.png', size: 3, type: 'image/png' }]);
  assert.deepEqual(task(next, 'dig').comments, [{ id: 'c', text: 'Ground is frozen', at: '2026-12-20T00:00:00.000Z' }]);
  assert.deepEqual(service.filesIn([next]), ['f']);
  assert.deepEqual(
    service.filterTasks(next, { query: 'frozen' }).map(item => item.id),
    ['dig']
  );
  next = service.removeFile(service.deleteComment(next, 'dig', 'c'), 'dig', 'f');
  assert.deepEqual([task(next, 'dig').comments, task(next, 'dig').files], [[], []]);
});

test('plans made before this still open', () => {
  const old = {
    id: 'o',
    title: 'Old',
    buckets: [{ id: 'b', name: 'To do' }],
    tasks: [
      {
        id: 't',
        title: 'A',
        bucketId: 'b',
        priority: 'normal',
        progress: 'not-started',
        dueDate: '2026-12-20'
      }
    ]
  };
  assert.deepEqual(service.stepCount(old.tasks[0]), { done: 0, all: 0 });
  assert.deepEqual(service.filesIn([old]), []);
  assert.equal(service.updateTask(old, 't', { title: 'B' }).tasks[0].startDate, '');
});

test('the timeline gives every dated task a bar, and leaves the others aside', () => {
  const { bars, undated } = timeline.barsOf(plan().tasks);
  assert.deepEqual(
    bars.map(bar => [bar.task.id, bar.from, bar.to, bar.days]),
    [
      ['dig', '2026-12-21', '2026-12-23', 3],
      ['plant', '2026-12-28', '2026-12-28', 1],
      ['seeds', '2026-12-20', '2026-12-20', 1]
    ]
  );
  assert.deepEqual(
    undated.map(item => item.id),
    ['some']
  );
});

test('days are counted across months, years and clock changes', () => {
  assert.equal(timeline.daysBetween('2026-12-30', '2027-01-02'), 3);
  assert.equal(timeline.daysBetween('2026-10-03', '2026-10-05'), 2);
  assert.equal(timeline.shiftDay('2026-12-31', 1), '2027-01-01');
});

test('the timeline has room round the work and always shows today', () => {
  const { bars } = timeline.barsOf(plan().tasks);
  const range = timeline.rangeOf(bars, '2026-12-20');
  assert.ok(range.from <= '2026-12-13' && range.to >= '2027-01-04', JSON.stringify(range));
  assert.equal(new Date(`${range.from}T00:00:00Z`).getUTCDay(), 1, 'it starts on a Monday');
  const alone = timeline.rangeOf([], '2026-12-20');
  assert.ok(alone.from < '2026-12-20' && alone.to > '2026-12-20');
});

test('a task with one date keeps one date when it is moved', () => {
  const { bars } = timeline.barsOf(plan().tasks);
  assert.deepEqual(timeline.dragged(bars[1], 'move', 2), { startDate: '', dueDate: '2026-12-30' });
  assert.deepEqual(timeline.dragged(bars[2], 'move', 2), { startDate: '2026-12-22', dueDate: '' });
  assert.deepEqual(timeline.dragged(bars[1], 'end', 2), { startDate: '2026-12-28', dueDate: '2026-12-30' }, 'making it longer gives it both');
});

test('the arrow keys of the board leave the bars of the timeline alone', () => {
  const { groups } = require('../src/planner-shortcuts.js');
  const arrow = groups.flatMap(group => group.entries).find(entry => entry.keys === 'ArrowRight');
  const on = kind => ({ target: { matches: selector => selector.split(',').some(one => one.trim() === kind) } });
  assert.equal(arrow.when(on('.planner-line')), false);
  assert.equal(arrow.when(on('.planner-task-card')), true);
});

test('dragging a bar moves it, and dragging an end makes it longer or shorter', () => {
  const [dig] = timeline.barsOf(plan().tasks).bars;
  assert.deepEqual(timeline.dragged(dig, 'move', 2), {
    startDate: '2026-12-23',
    dueDate: '2026-12-25'
  });
  assert.deepEqual(timeline.dragged(dig, 'end', 4), {
    startDate: '2026-12-21',
    dueDate: '2026-12-27'
  });
  assert.deepEqual(timeline.dragged(dig, 'start', -1), {
    startDate: '2026-12-20',
    dueDate: '2026-12-23'
  });
  assert.deepEqual(timeline.dragged(dig, 'start', 9), { startDate: '2026-12-23', dueDate: '2026-12-23' }, 'never past the other end');
  assert.deepEqual(timeline.dragged(dig, 'end', -9), {
    startDate: '2026-12-21',
    dueDate: '2026-12-21'
  });
});
