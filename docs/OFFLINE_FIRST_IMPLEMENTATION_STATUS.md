# Brightdesk Planner — Offline-First and Rust Implementation Status

**Repository:** `Brightdesk-Planner`  
**Scope:** This standalone application only. Brightdesk Suite is separate.  
**Current overall state:** **Not yet evidenced**.

## Rust native support inventory

A Rust Cargo workspace, N-API 8 `brightdesk-engine`, `src/rust-engine.js`, JavaScript fallback, preload/main IPC, native build script and `rust:*` package scripts are present. Current exports include source chunking/analysis and embedding-vector normalisation/similarity/ranking. Actual use in Planner scheduling/progress workflows and measured speedup are not yet evidenced.

**Candidate workload to profile:** Profile large local project schedule recalculation, date-range/overlap checks, dependency graphs and bulk task progress aggregation. Reuse the existing engine or add one bounded operation after benchmarking; preserve current Planner scheduling semantics.

Required outcome:
- Confirm the packaged native module loads in the actual Planner app on Windows, macOS and Linux.
- Connect Rust to a real local schedule/date/dependency calculation path only where profiling demonstrates benefit.
- Benchmark the same synthetic plans/tasks through Rust and JavaScript and verify identical user-visible results.
- Keep native calls deterministic, bounded, validated and crash-safe; if native loading fails, preserve core Planner work through the JS fallback.
- Rust must remain local and network-free; no remote embedding provider or cloud dependency.

## Rust local-search benchmark evidence

- Workflow: [Planner native-engine quality run](https://github.com/conz20/Brightdesk-Planner/actions/runs/50516902376)
- Commit: `c6a75a596babc866f102b9705413d5c4f3bf0f23`
- Synthetic input: 9,000 fields, 5,418,046 bytes, two matching fields.
- Exact Rust/JavaScript result parity: passed.
- Median JavaScript search: 2.323 ms.
- Median packed Rust search: 1.614 ms.
- Measured Rust speed-up: 1.439× on the Ubuntu CI runner.
- The UI therefore keeps JavaScript as the default for datasets below 5 MiB and only attempts Rust search above that measured workload size. Unsupported/non-ASCII input and native failures fall back to JavaScript.
- This benchmark is a synthetic Ubuntu result, not a claim of identical speed-up on Windows or macOS. Packaged runtime checks for each OS remain separate requirements.

## Offline-first acceptance record

| Requirement | Status | Evidence / commit |
| --- | --- | --- |
| Clean offline installation and first launch | Not yet evidenced | Outstanding |
| Create, edit, save, close and reopen local plans | Not yet evidenced | Outstanding |
| Product workflow: projects, plans, tasks, dates, dependencies, board/schedule views and progress offline | Not yet evidenced | Outstanding |
| Local search and data export/import as supported | Not yet evidenced | Outstanding |
| Interrupted-save and recovery behaviour | Not yet evidenced | Outstanding |
| Local workflow continues during loss of connectivity | Not yet evidenced | Outstanding |
| Optional update/language-resource failure affects only that feature | Not yet evidenced | Outstanding |
| Approved optional functionality returns without app restart | Not yet evidenced | Outstanding |
| Outbound destinations limited to approved official update/resource hosts | Not yet evidenced | Outstanding |
| No project/task content, names or paths leave the device | Not yet evidenced | Outstanding |
| Installed fonts/dictionaries/language resources work offline | Not yet evidenced | Outstanding |
| Local migration and project preservation offline | Not yet evidenced | Outstanding |
| Rust native module loads and serves a real Planner workflow | Not yet evidenced | Outstanding |
| JavaScript fallback parity and native-load failure handling | Not yet evidenced | Outstanding |
| Rust format, Clippy, Cargo tests and Node/N-API integration tests | Not yet evidenced | Outstanding |
| Windows packaged native runtime verification | Not yet evidenced | Outstanding |
| macOS packaged native runtime verification | Not yet evidenced | Outstanding |
| Linux packaged native runtime verification | Not yet evidenced | Outstanding |

## Evidence format

Record repository, full commit SHA, build/version, OS/version/architecture, network isolation method, procedure, result, synthetic workload benchmark and CI/report links. Never include private plans or project contents in logs.

An existing Rust crate or passing Cargo tests does not prove that Planner uses Rust in an actual local workflow.

## Packaged Rust evidence, 20 December 2026

Commit `ed02f883469952b2bad54d4cbbf411b760675322`, Node.js 26.14.0, Rust 1.100.1, Electron 45.8.0, GitHub-hosted runners.

| Build | Result | Rust inside the packaged program |
| --- | --- | --- |
| [Build mac installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613487) | success | Loaded and gave the right answer (darwin arm64) |
| [Build linux installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613467) | success | Loaded and gave the right answer (linux x64) |
| [Build win installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613429) | success | Loaded and gave the right answer (win32 x64) |

Benchmark on Linux x64 (two cores): Local task search, 5.4 MB: JavaScript 2.70 ms, Rust 2.92 ms (0.93x). Same result. **Rust gives no benefit here**, and the JavaScript search has already drawn the answer when Rust runs. Changing one task in a chain of 5,000 linked tasks took 330 ms and takes 17 ms after a better method in JavaScript, so Rust is not needed there.

**Not shown by these builds:** running the installer itself, upgrading, removing, and the offline and reconnection tests in section 8 of the contract.
