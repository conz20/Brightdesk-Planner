"use strict";

// A change merged into main starts a run that builds no installers. It must not cancel an installer build
// started by hand, so each kind of start (push, pull request, manual) waits in its own lane.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const workflow = fs.readFileSync(
  path.join(__dirname, "..", ".github", "workflows", "product-installers.yml"),
  "utf8",
);

test("a merge into main cannot cancel an installer build started by hand", () => {
  const concurrency = workflow.match(/^concurrency:\n((?: {2}.*\n)+)/m);
  assert.ok(concurrency, "the installer workflow has a concurrency setting");
  const group = concurrency[1].match(/group:\s*(.+)/)[1];
  assert.match(
    group,
    /\$\{\{\s*github\.event_name\s*\}\}/,
    "the lane includes how the run was started",
  );
  assert.match(
    group,
    /\$\{\{\s*github\.ref\s*\}\}/,
    "the lane still includes the branch",
  );
});
