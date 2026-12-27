'use strict';

// Every GitHub Actions job that runs the test suite must install the locked
// dependencies first. Without `npm ci`, the tests that load jszip, exceljs or
// electron-builder fail before an installer can be built.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflowDirectory = path.join(__dirname, '..', '.github', 'workflows');

function jobsOf(workflowText) {
  const lines = workflowText.split(/\r?\n/);
  const start = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (start === -1) return [];
  const jobs = [];
  let current = null;
  for (const line of lines.slice(start + 1)) {
    const jobHeader = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (jobHeader) {
      current = { name: jobHeader[1], lines: [] };
      jobs.push(current);
    } else if (/^\S/.test(line)) {
      break;
    } else if (current) {
      current.lines.push(line);
    }
  }
  return jobs;
}

function firstLine(lines, pattern) {
  return lines.findIndex((line) => pattern.test(line));
}

const workflowFiles = fs.readdirSync(workflowDirectory)
  .filter((name) => /\.ya?ml$/.test(name))
  .sort();

test('the repository has GitHub Actions workflows to check', () => {
  assert.ok(workflowFiles.length > 0);
});

for (const file of workflowFiles) {
  const text = fs.readFileSync(path.join(workflowDirectory, file), 'utf8');
  for (const job of jobsOf(text)) {
    const runsTests = firstLine(job.lines, /\bnpm (?:test|run test\b)/);
    if (runsTests === -1) continue;
    test(`${file} job "${job.name}" installs locked dependencies before running the tests`, () => {
      const installs = firstLine(job.lines, /\bnpm ci\b/);
      assert.notEqual(installs, -1, `${file} job "${job.name}" runs the tests without npm ci`);
      assert.ok(installs < runsTests, `${file} job "${job.name}" runs the tests before npm ci`);
    });
  }
}
