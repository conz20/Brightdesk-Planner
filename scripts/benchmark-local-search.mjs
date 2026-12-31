import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { engineInfo, searchTextMatchesPacked } from "./rust-engine.mjs";

const info = engineInfo();
if (info.native !== true) {
  throw new Error("The local-search benchmark requires the compiled Rust native engine.");
}

const query = "customer-042";
const fieldCount = 9000;
const fields = Array.from({ length: fieldCount }, (_, index) => {
  const id = String(index).padStart(5, "0");
  const note = `Customer ${id} has a local planning note, project status, due date and owner metadata.`;
  return note.repeat(7);
});
fields[420] += " CUSTOMER-042 follow-up";
fields[421] += " CUSTOMER-042 follow-up";

function javascriptSearch() {
  const needle = query.toLowerCase();
  const matches = [];
  fields.forEach((field, index) => {
    if (field.toLowerCase().includes(needle)) matches.push(index);
  });
  return matches;
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const expected = javascriptSearch();
const native = searchTextMatchesPacked(query, fields.join("\0"));
assert.deepEqual(native, expected, "Rust and JavaScript search results must match exactly.");

for (let i = 0; i < 3; i += 1) {
  javascriptSearch();
  searchTextMatchesPacked(query, fields.join("\0"));
}
const jsTimes = [];
const rustTimes = [];
for (let i = 0; i < 9; i += 1) {
  let start = performance.now();
  javascriptSearch();
  jsTimes.push(performance.now() - start);

  start = performance.now();
  searchTextMatchesPacked(query, fields.join("\0"));
  rustTimes.push(performance.now() - start);
}
const jsMedianMs = median(jsTimes);
const rustMedianMs = median(rustTimes);
const totalBytes = fields.reduce((sum, field) => sum + Buffer.byteLength(field, "utf8"), 0);
process.stdout.write(JSON.stringify({
  benchmark: "Brightdesk Planner local task search",
  engine: info.engine,
  candidateFields: fields.length,
  totalBytes,
  matchingFields: expected.length,
  javascriptMedianMs: Number(jsMedianMs.toFixed(3)),
  rustMedianMs: Number(rustMedianMs.toFixed(3)),
  rustSpeedup: Number((jsMedianMs / rustMedianMs).toFixed(3)),
  parity: true
}, null, 2) + "\n");
