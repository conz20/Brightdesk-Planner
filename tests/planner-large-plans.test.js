"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const planner = require("../src/planner-service");
const work = require("../src/planner-work");

const day = (n) =>
  new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
const planOf = (tasks) => ({
  ...planner.createPlan(
    { title: "Plan" },
    { id: "p", bucketId: "b", now: "2026-01-01T00:00:00.000Z" },
  ),
  tasks: tasks.map((task) => ({
    title: task.id,
    bucketId: "b",
    priority: "normal",
    progress: "not-started",
    description: "",
    assignedTo: "",
    labels: [],
    ...task,
  })),
});

// The plain definitions, written the slow way, to compare the answers with.
const after = (plan, id) =>
  plan.tasks.filter((task) => task.waits?.includes(id));
const leads = (plan, from, to) =>
  from === to || after(plan, from).some((task) => leads(plan, task.id, to));
function slack(plan) {
  const open = plan.tasks.filter(
    (task) => task.progress !== "completed" && (task.dueDate || task.startDate),
  );
  const end = (task) => task.dueDate || task.startDate;
  const begin = (task) => task.startDate || task.dueDate;
  const last = open.map(end).sort().at(-1);
  // A task that is late already has no room, and never less than none.
  const room = (task) => {
    const latest = [
      last,
      ...after(plan, task.id)
        .filter((next) => open.includes(next))
        .map((next) =>
          work.shiftDay(begin(next), room(next) - (next.milestone ? 0 : 1)),
        ),
    ].sort()[0];
    return Math.max(0, work.daysBetween(end(task), latest));
  };
  return new Map(open.map((task) => [task.id, room(task)]));
}

// Repeatable made-up numbers, so a failure can be looked at again.
function numbers(seed) {
  let state = seed;
  return (most) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * most);
  };
}

test("dependencies and the critical path give the plain answers on 60 made-up plans", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const pick = numbers(seed);
    const plan = planOf(
      Array.from({ length: 14 }, (_, i) => {
        const start = pick(40);
        const waits = [
          ...new Set(
            Array.from({ length: i ? pick(3) : 0 }, () => `t${pick(i)}`),
          ),
        ];
        return {
          id: `t${i}`,
          startDate: day(start),
          dueDate: day(start + pick(5)),
          milestone: pick(6) === 0,
          progress: pick(5) ? "not-started" : "completed",
          ...(waits.length ? { waits } : {}),
        };
      }),
    );
    assert.deepEqual(
      [...work.slackOf(plan)],
      [...slack(plan)],
      `slack, plan ${seed}`,
    );
    for (const from of plan.tasks)
      for (const to of plan.tasks)
        assert.equal(
          work.leadsTo(plan, from.id, to.id),
          leads(plan, from.id, to.id),
          `plan ${seed}: ${from.id} to ${to.id}`,
        );
  }
});

test("a chain of 20,000 linked tasks can be changed, checked and measured", () => {
  const count = 20_000;
  const plan = planOf(
    Array.from({ length: count }, (_, i) => ({
      id: `t${i}`,
      startDate: day(i),
      dueDate: day(i),
      ...(i ? { waits: [`t${i - 1}`] } : {}),
    })),
  );
  const moved = planner.updateTask(
    plan,
    "t0",
    { dueDate: day(2) },
    { now: "2026-01-01T00:00:00.000Z" },
  );
  assert.equal(moved.tasks.at(-1).dueDate, day(count + 1));
  assert.equal(work.leadsTo(plan, "t0", `t${count - 1}`), true);
  assert.ok(
    [...work.slackOf(plan).values()].every((days) => days === 0),
    "every task in one chain is on the critical path",
  );
  assert.throws(
    () => planner.updateTask(plan, "t0", { waits: [`t${count - 1}`] }),
    /wait for each other/,
  );
});

test("a chain of 20,000 linked subtasks moves as fast and ends on the same day", () => {
  const count = 20_000;
  const each = 10;
  const tasks = [];
  for (let i = 0; i < count; i += 1) {
    if (i % each === 0)
      tasks.push({ id: `g${i / each}`, startDate: day(i), dueDate: day(i) });
    tasks.push({
      id: `t${i}`,
      startDate: day(i),
      dueDate: day(i),
      parent: `g${Math.floor(i / each)}`,
      ...(i ? { waits: [`t${i - 1}`] } : {}),
    });
  }
  const moved = planner.updateTask(
    planOf(tasks),
    "t0",
    { dueDate: day(2) },
    { now: "2026-01-01T00:00:00.000Z" },
  );
  const of = (id) => moved.tasks.find((task) => task.id === id);
  assert.equal(of(`t${count - 1}`).dueDate, day(count + 1));
  assert.equal(of("g0").startDate, day(0));
  assert.equal(of("g0").dueDate, day(each + 1));
  assert.equal(of(`g${count / each - 1}`).dueDate, day(count + 1));
  assert.equal(work.slackOf(moved).get("g0"), 0);
  assert.throws(
    () => planner.updateTask(moved, "t0", { waits: [`g${count / each - 1}`] }),
    /wait for each other/,
  );
});

test("a damaged plan whose tasks go in a circle still opens its critical path", () => {
  const plan = planOf([
    { id: "a", startDate: day(0), dueDate: day(1), waits: ["b"] },
    { id: "b", startDate: day(2), dueDate: day(3), waits: ["a"] },
  ]);
  assert.equal(work.slackOf(plan).size, 2);
});
