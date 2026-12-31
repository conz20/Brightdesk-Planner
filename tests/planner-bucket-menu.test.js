"use strict";
// The right-click menu of a bucket heading: Add task, Rename bucket… and Delete bucket.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const win = fs.readFileSync(
  path.join(root, "src", "planner-window.js"),
  "utf8",
);
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const service = require("../src/planner-service.js");
const start = win.indexOf("function openBucketMenu");
const menu = win.slice(
  start,
  win.indexOf("// The right-click menu of a task card", start),
);

test("every bucket heading opens the menu on a right-click, where the mouse is", () => {
  assert.match(
    win,
    /column\.querySelector\('header'\)\.addEventListener\('contextmenu', event => openBucketMenu\(event, column\.dataset\.bucketId\)\)/,
  );
  assert.match(menu, /event\.preventDefault\(\)/);
  assert.match(menu, /left: event\.clientX, bottom: event\.clientY/);
});

test("Add task opens the task form in that bucket", () => {
  assert.match(
    menu,
    /caption: 'Add task', pick: \(\) => openTask\(null, bucketId\)/,
  );
});

test("Rename bucket asks for the name and leaves an empty or unchanged name alone", () => {
  assert.match(
    menu,
    /frame\.ask\('Bucket name', bucket\.name, \{ action: 'Rename' \}\)/,
  );
  assert.match(
    menu,
    /if \(name === null \|\| !name\.trim\(\) \|\| name\.trim\(\) === bucket\.name\) return;/,
  );
  assert.match(menu, /service\.renameBucket\(now, bucketId, name\)/);
});

test("Delete bucket asks first, is not offered for the last bucket, and keeps the tasks", () => {
  assert.match(menu, /plan\.buckets\.length > 1/);
  assert.match(
    menu,
    /window\.confirm\('Delete this bucket and move its tasks to another bucket\?'\)/,
  );
  let plan = service.createPlan({ title: "Launch" });
  plan = service.addBucket(plan, { name: "Doing" });
  const [first, second] = plan.buckets;
  plan = service.addTask(plan, {
    title: "Book the venue",
    bucketId: second.id,
  });
  const after = service.deleteBucket(plan, second.id);
  assert.deepEqual(
    after.buckets.map((bucket) => bucket.id),
    [first.id],
  );
  assert.equal(after.tasks[0].bucketId, first.id);
  assert.throws(
    () => service.deleteBucket(after, first.id),
    /at least one bucket/,
  );
  assert.equal(
    service.renameBucket(after, first.id, "In progress").buckets[0].name,
    "In progress",
  );
});

test("every word of the menu is in every window-words file", () => {
  const dir = path.join(root, "src", "window-words");
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json"));
  assert.ok(files.length >= 51, `${files.length} window-words files`);
  for (const name of files) {
    const words = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    for (const phrase of [
      "Add task",
      "Rename bucket…",
      "Delete bucket",
      "Bucket name",
      "Rename",
    ])
      assert.ok(
        typeof words[phrase] === "string" && words[phrase].trim(),
        `${name}: ${phrase}`,
      );
  }
});

test("the README describes the menu", () => {
  assert.match(readme, /\*\*Right-click a bucket heading\*\*/);
});
