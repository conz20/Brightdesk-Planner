"use strict";

// An Excel template becomes a plan: its buckets, and tasks with dates, owners, priorities and notes.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  planFromRows,
  previewHtml,
  openTemplate,
} = require("../src/template-plan");

const ROWS = [
  ["Product launch plan"],
  ["Task", "Phase", "Start", "Due", "Owner", "Priority", "Budget"],
  [
    "Write the launch brief",
    "Prepare",
    new Date(Date.UTC(2027, 1, 1)),
    new Date(Date.UTC(2027, 1, 5)),
    "Ava",
    "High",
    "500",
  ],
  [
    "Design the landing page",
    "prepare",
    "2027-02-08",
    "2027-02-19",
    "Ben",
    "",
    "",
  ],
  [
    "Send the announcement",
    "Launch",
    "2027-03-09",
    "2027-03-01",
    "Ava",
    "",
    "",
  ],
  ["Review the results", "", "soon", "", "", "Low", ""],
];

test("the title line is left out, and each phase becomes one bucket in the order it first appears", () => {
  const { source } = planFromRows(ROWS);
  assert.deepEqual(
    source.buckets.map((bucket) => bucket.name),
    ["Prepare", "Launch", "To do"],
    "phase names match without caring about capitals",
  );
  assert.equal(source.tasks.length, 4);
  assert.equal(source.tasks[1].bucketId, source.tasks[0].bucketId);
  assert.equal(
    source.tasks[3].bucketId,
    source.buckets[2].id,
    "a task without a phase goes in To do",
  );
});

test("dates, owners, priorities and other columns find their place in each task", () => {
  const { source } = planFromRows(ROWS);
  const brief = source.tasks[0];
  assert.equal(brief.startDate, "2027-02-01");
  assert.equal(brief.dueDate, "2027-02-05");
  assert.equal(brief.assignedTo, "Ava");
  assert.equal(brief.priority, "high");
  assert.equal(
    brief.description,
    "Budget: 500",
    "a column Planner has no place for is kept in the notes",
  );
  assert.equal(source.tasks[3].priority, "low");
});

test("a start after the due date, and a date that cannot be read, are left out and named", () => {
  const { source, warnings } = planFromRows(ROWS);
  assert.equal(source.tasks[2].startDate, "");
  assert.equal(source.tasks[2].dueDate, "2027-03-01");
  assert.equal(source.tasks[3].startDate, "");
  assert.ok(warnings.some((line) => /started after it was due/.test(line)));
  assert.ok(warnings.some((line) => /dates could not be read/.test(line)));
  assert.ok(
    warnings.some((line) => /starts on the day you make it/.test(line)),
  );
});

test("a template without column names uses its first column as the tasks, in one bucket", () => {
  const { source } = planFromRows([
    ["Plan the trip"],
    ["Book flights"],
    ["Pack"],
  ]);
  assert.deepEqual(
    source.tasks.map((task) => task.title),
    ["Plan the trip", "Book flights", "Pack"],
  );
  assert.equal(source.buckets.length, 1);
  assert.ok(planFromRows([]).warnings.some((line) => /No tasks/.test(line)));
});

test("the imported plan is built like a Planner template: new names, and dates moved to start on the chosen day", () => {
  const templates = require("../src/planner-templates");
  const service = require("../src/planner-service");
  const { source } = planFromRows(ROWS);
  const plan = templates.build(source, {
    title: "Product launch plan",
    start: "2027-06-07",
  });
  assert.equal(plan.title, "Product launch plan");
  assert.equal(plan.tasks[0].startDate, "2027-06-07");
  assert.equal(plan.tasks[0].dueDate, "2027-06-11");
  assert.notEqual(plan.tasks[0].id, source.tasks[0].id);
  assert.ok(
    plan.tasks.every((task) =>
      plan.buckets.some((bucket) => bucket.id === task.bucketId),
    ),
  );
  // Every task passes Planner's own checks.
  let checked = service.createPlan({ title: "Check" });
  checked = { ...checked, buckets: plan.buckets };
  for (const task of plan.tasks) checked = service.addTask(checked, task);
  assert.equal(checked.tasks.length, plan.tasks.length);
});

test("the preview shows the board with every word escaped", () => {
  const html = previewHtml({
    buckets: [{ id: "b", name: "<i>Plan</i>" }],
    tasks: [{ title: "A & B", bucketId: "b", dueDate: "2027-01-01" }],
  });
  assert.match(html, /&lt;i&gt;Plan&lt;\/i&gt;/);
  assert.match(html, /A &amp; B/);
});

test("the kept copy is read with each formula giving the value it showed", async () => {
  const ExcelJS = require("exceljs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "planner-template-"));
  const file = path.join(dir, "template.xlsx");
  const book = new ExcelJS.Workbook();
  book.addWorksheet("Plan").addRows([
    ["Task", "Due"],
    [{ formula: '"Kick"&"off"', result: "Kickoff" }, "2027-02-01"],
  ]);
  await book.xlsx.writeFile(file);
  try {
    const made = await openTemplate(file);
    assert.equal(made.kind, "planner-plan");
    assert.deepEqual(
      made.source.tasks.map((task) => [task.title, task.dueDate]),
      [["Kickoff", "2027-02-01"]],
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
