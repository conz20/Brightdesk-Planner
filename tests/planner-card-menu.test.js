"use strict";
// The right-click menu of a task card: open, progress, priority, bucket and delete.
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
const start = win.indexOf("function openCardMenu");
const menu = win.slice(start, win.indexOf("function arrangeCard", start));

test("every task card opens the menu on a right-click, where the mouse is", () => {
  assert.match(
    win,
    /card\.addEventListener\('contextmenu', event => openCardMenu\(event, task\)\)/,
  );
  assert.match(menu, /event\.preventDefault\(\)/);
  assert.match(menu, /left: event\.clientX, bottom: event\.clientY/);
});

test("progress choices say what a click will do, and in progress only shows before work starts", () => {
  assert.match(menu, /done \? 'Mark as not started' : 'Mark as completed'/);
  assert.match(menu, /progress: done \? 'not-started' : 'completed'/);
  assert.match(
    menu,
    /task\.progress === 'not-started' \? \[\{ caption: 'Mark as in progress', pick: \(\) => set\(\{ progress: 'in-progress' \}\) \}\]/,
  );
});

test("the three priorities are offered, with the current one marked", () => {
  for (const [value, caption] of [
    ["high", "High priority"],
    ["normal", "Normal priority"],
    ["low", "Low priority"],
  ])
    assert.ok(menu.includes(`['${value}', '${caption}']`), caption);
  assert.match(menu, /current: task\.priority === priority/);
});

test("Move to bucket… lists only the other buckets, by their own names", () => {
  assert.match(
    menu,
    /plan\.buckets\.filter\(bucket => bucket\.id !== task\.bucketId\)/,
  );
  assert.match(
    menu,
    /caption: bucket\.name, own: true, pick: \(\) => set\(\{ bucketId: bucket\.id \}\)/,
  );
});

test("Delete task asks first with the board's words and goes through the service", () => {
  assert.match(
    menu,
    /isParent\(plan, task\.id\) \? 'Delete this task\? Its subtasks are kept\.' : 'Delete this task\?'/,
  );
  assert.match(
    menu,
    /ui\(\)\.change\(\(service, now\) => service\.deleteTask\(now, task\.id\)\)/,
  );
});

test("every word of the menu is in every window-words file", () => {
  const dir = path.join(root, "src", "window-words");
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(".json"));
  assert.ok(files.length >= 51, `${files.length} window-words files`);
  const phrases = [
    "Open",
    "Mark as completed",
    "Mark as not started",
    "Mark as in progress",
    "High priority",
    "Normal priority",
    "Low priority",
    "Move to bucket…",
    "Delete task",
  ];
  for (const name of files) {
    const words = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    for (const phrase of phrases)
      assert.ok(
        typeof words[phrase] === "string" && words[phrase].trim(),
        `${name}: ${phrase}`,
      );
  }
});

test("the README describes the menu", () => {
  assert.match(readme, /\*\*Right-click a task card\*\*/);
});
