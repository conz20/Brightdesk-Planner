import test from "node:test";
import assert from "node:assert/strict";
import { engineInfo, normalizeEmbedding, cosineSimilarity, rankEmbeddings, chunkSource, analyzeSource } from "../scripts/rust-engine.mjs";
test("loads the native engine or a compatible JavaScript fallback", () => {
  const info = engineInfo();
  assert.ok(info.native === true || info.fallback === true);
  assert.equal(typeof info.engine, "string");
  if (process.env.BRIGHTDESK_REQUIRE_NATIVE_ENGINE === "1") {
    assert.equal(info.native, true);
    assert.equal(info.nodeApiVersion, 8);
    assert.ok(info.capabilities.includes("vector-ranking"));
    assert.ok(info.capabilities.includes("local-task-search-packed"));
  }
});
test("normalizes vectors and rejects zero vectors",()=>{const v=normalizeEmbedding([3,4]);assert.ok(Math.abs(v[0]-0.6)<1e-10);assert.throws(()=>normalizeEmbedding([0,0]),/non-zero/i);});
test("ranks candidate embeddings",()=>{assert.equal(cosineSimilarity([1,0],[2,0]),1);assert.deepEqual(rankEmbeddings([1,0],[[0,1],[1,0],[2,0]]).map(x=>x.index),[1,2,0]);});
test("chunks Unicode and analyses source",()=>{const s="🦀".repeat(100),c=chunkSource(s,128);assert.ok(c.every(x=>Buffer.byteLength(x)<=128));assert.equal(c.join(""),s);assert.equal(analyzeSource("one two\nthree").tokenCount,3);});
import { readFileSync } from "node:fs";
const mainProcessSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
test("registers each native engine import and IPC handler exactly once", () => {
  const importText = "const nativeEngine = require('./rust-engine');";
  const handlerText = "ipcMain.handle('native:engine-info'";
  assert.equal(mainProcessSource.split(importText).length - 1, 1);
  assert.equal(mainProcessSource.split(handlerText).length - 1, 1);
});

import fallbackModule from "../src/rust-engine-fallback.js";
const { createJavaScriptFallback } = fallbackModule;

test("JavaScript fallback matches the native engine's core contract", () => {
  const fallback = createJavaScriptFallback();
  const info = fallback.engineInfo();
  assert.equal(info.engine, "Brightdesk JavaScript Fallback");
  assert.equal(info.native, false);
  assert.equal(info.nodeApiVersion, 0);
  assert.deepEqual(fallback.analyzeSource("one two\nthree"), {
    bytes: 13,
    lines: 2,
    tokenCount: 3
  });
  assert.deepEqual(fallback.normalizeEmbedding([3, 4]), [0.6, 0.8]);
  assert.deepEqual(fallback.searchTextMatchesPacked("report", "Prepare REPORT\0review notes\0report due"), [0, 2]);
  assert.equal(fallback.cosineSimilarity([1, 0], [2, 0]), 1);
  assert.deepEqual(
    fallback.rankEmbeddings([1, 0], [[0, 1], [1, 0], [2, 0]]).map(item => item.index),
    [1, 2, 0]
  );
});

test("JavaScript fallback chunks Unicode within the byte limit", () => {
  const fallback = createJavaScriptFallback();
  const source = "🦀".repeat(100);
  const chunks = fallback.chunkSource(source, 128);
  assert.ok(chunks.every(chunk => Buffer.byteLength(chunk) <= 128));
  assert.equal(chunks.join(""), source);
});

test("JavaScript fallback rejects unsafe vector and chunk inputs", () => {
  const fallback = createJavaScriptFallback();
  assert.throws(() => fallback.normalizeEmbedding([0, 0]), /non-zero/i);
  assert.throws(() => fallback.normalizeEmbedding([Number.NaN]), /finite/i);
  assert.throws(() => fallback.cosineSimilarity([1], [1, 2]), /matching dimensions/i);
  assert.throws(() => fallback.chunkSource("text", 64), /between 128 and 16000/i);
});


const productBuilderConfig = readFileSync(
  new URL("../electron-builder.app.config.js", import.meta.url),
  "utf8"
);
test("desktop installer includes and unpacks the native Rust addon", () => {
  assert.ok(productBuilderConfig.includes("'native/brightdesk_engine.node'"));
  assert.ok(productBuilderConfig.includes("asarUnpack: ['native/brightdesk_engine.node']"));
});


const rustWorkflowSource = readFileSync(
  new URL("../.github/workflows/quality.yml", import.meta.url),
  "utf8"
);
test("product quality workflow builds Rust before requiring the native engine in tests", () => {
  assert.match(rustWorkflowSource, /uses:\s*actions\/checkout@[0-9a-f]{40}/);
  assert.match(rustWorkflowSource, /uses:\s*actions\/setup-node@[0-9a-f]{40}/);
  assert.ok(rustWorkflowSource.includes("toolchain: 1.100.1"));
  assert.ok(rustWorkflowSource.includes("npm run rust:check"));
  assert.ok(rustWorkflowSource.includes('BRIGHTDESK_REQUIRE_NATIVE_ENGINE: "1"'));
  assert.ok(rustWorkflowSource.includes("run: npm test"));
});

import { searchTextMatches as exportedSearchTextMatches } from "../scripts/rust-engine.mjs";
import { searchTextMatchesPacked as exportedSearchTextMatchesPacked } from "../scripts/rust-engine.mjs";
const plannerPreloadSource = readFileSync(new URL("../src/preload.js", import.meta.url), "utf8");
const plannerWorkspaceSource = readFileSync(new URL("../src/planner-workspace.js", import.meta.url), "utf8");
test("local task search is exported and wired through the preload", () => {
  assert.deepEqual(exportedSearchTextMatches("report", ["Prepare REPORT", "review notes"]), [0]);
  assert.ok(plannerPreloadSource.includes("native:search-text-matches"));
  assert.ok(plannerWorkspaceSource.includes("nativeSearchCache"));
  assert.ok(plannerWorkspaceSource.includes("searchTextMatchesPacked(searched.trim(), texts.join('\\0'))"));
  assert.ok(plannerWorkspaceSource.includes("plan.tasks.length < 100"));
  assert.ok(plannerWorkspaceSource.includes("bytes < 5 * 1024 * 1024 || bytes > 8 * 1024 * 1024 || texts.length > 10_000"));
});

test("packed Rust task search preserves field indexes with a single native string argument", () => {
  assert.deepEqual(exportedSearchTextMatchesPacked("report", "Prepare REPORT\0review notes\0report due"), [0, 2]);
  assert.throws(() => exportedSearchTextMatchesPacked("é", "report"), /ASCII/i);
  assert.throws(() => exportedSearchTextMatchesPacked("report", "é"), /ASCII/i);
});
