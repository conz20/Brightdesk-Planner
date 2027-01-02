# Brightdesk Planner — Offline-First and Rust Implementation Status

**Repository:** `Brightdesk-Planner`  
**Scope:** This standalone application only. Brightdesk Suite is separate.  
**Current overall state:** **Not yet evidenced**.

## Ribbon and toolbar with ticks only, 2 January 2027

Branch `fix/ribbon-stays-still`.

- **What it does:** both lists of the page are about ticks. A tick shows a tab, or puts a button in the title bar. Nothing is added, removed or moved by hand, and nothing leaves its group. The ribbon also fits the window as soon as it is drawn, so the page under it does not move. Nothing here makes a request.
- **Commands and results (Linux x86_64 container, Node.js 26.15.1, Electron from package-lock):**
  - `npm test`: 625 passed, 0 failed.
  - `BRIGHTDESK_OFFLINE_E2E=1 xvfb-run -a node --test tests/settings-pages.e2e.test.js`: 1 of 1 passed, with the network off. No request was attempted.
- **Windows and macOS:** outstanding until the checks have run there.

## Ribbon and toolbar, 2 January 2027

Branch `feat/settings`.

- **What it does:** File, Options, Ribbon and toolbar lists everything on the ribbon behind arrows, with the pictures of the ribbon, and changes the small buttons in the title bar. The choices are kept on this computer. Nothing here makes a request.
- **Commands and results (Linux x86_64 container, Node.js 26.15.1, Electron from package-lock):**
  - `npm test`: 618 passed, 0 failed.
  - `BRIGHTDESK_OFFLINE_E2E=1 xvfb-run -a node --test tests/settings-pages.e2e.test.js`: 1 of 1 passed. In a real window with the network off, the list is compared with the ribbon itself, and a button is added to the title bar, moved, pressed, removed and still there after the window loads again. No request was attempted.
- **Windows and macOS:** outstanding until the checks have run there.

## Settings in one place, 2 January 2027

Branch `feat/settings`, made from `ed57940fdcbf2b772aa746237e2cfe573df5e87e`.

- **What it does:** File, Options shows every setting as groups of pages, with a search. Each switch is kept on this computer. Nothing here makes a request.
- **Commands and results (Linux x86_64 container, Node.js 26.15.1, Electron from package-lock):**
  - `npm test`: 636 tests: 607 passed, 0 failed, 29 skipped.
  - `BRIGHTDESK_OFFLINE_E2E=1 xvfb-run -a node --test tests/settings-pages.e2e.test.js`: 1 of 1 passed. In a real window with the network off, every page opens, every switch is turned over and back, and search finds a setting. No request was attempted.
- **Windows and macOS:** outstanding until the checks have run there.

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

Commit `ed02f883469952b2bad54d4cbbf411b760675322`, Node.js 26.14.0, Rust 1.101.0, Electron 45.8.0, GitHub-hosted runners.

| Build | Result | Rust inside the packaged program |
| --- | --- | --- |
| [Build mac installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613487) | success | Loaded and gave the right answer (darwin arm64) |
| [Build linux installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613467) | success | Loaded and gave the right answer (linux x64) |
| [Build win installer](https://github.com/conz20/Brightdesk-Planner/actions/runs/50561912110/job/156014613429) | success | Loaded and gave the right answer (win32 x64) |

Benchmark on Linux x64 (two cores): Local task search, 5.4 MB: JavaScript 2.70 ms, Rust 2.92 ms (0.93x). Same result. **Rust gives no benefit here**, and the JavaScript search has already drawn the answer when Rust runs. Changing one task in a chain of 5,000 linked tasks took 330 ms and takes 17 ms after a better method in JavaScript, so Rust is not needed there.

## Installed product evidence, 20 December 2026

`node scripts/verify-installer.js <win|mac|linux> <installer folder>` installs the finished installer, makes work through the product's own window with the internet cut off, ends the program without warning, opens it again, loses and regains the connection, installs again over the top, checks the work is still there, and uninstalls. Node.js 26.14.0, Electron 45.8.0.

| System | Result |
| --- | --- |
| Windows Server 2025 x64, installer, commit `b547e95`, [GitHub job 156180357143](https://github.com/conz20/Brightdesk-Planner/actions/jobs/156180357143) | Passed |
| macOS arm64, disk image and package, commit `b547e95`, [GitHub job 156180357112](https://github.com/conz20/Brightdesk-Planner/actions/jobs/156180357112) | Passed |
| Linux x64, deb and AppImage, commit `b547e95`, [GitHub job 156180357130](https://github.com/conz20/Brightdesk-Planner/actions/jobs/156180357130) | Passed |
| Later merges of `main`, on Linux x64 from the source | Full test suite, required Rust and offline use passed; the installers are built and tested again in the pull request |
| macOS on Intel processors | Outstanding: GitHub's free Macs are Apple silicon; the universal build is not yet run on an Intel Mac |

The internet is replaced by a local stand-in that records every request made by the windows and by the program behind them. Nothing was requested until new fonts were asked for, and then only `raw.githubusercontent.com` was contacted. Automatic updates stay switched off until a release exists.

A Rust module that was cut short ended the whole program on Linux. Its length is now checked before loading, and the JavaScript version takes over. Planner, Lists and Forms were opened with the module missing and made for another processor; Planner and Lists also with it cut short after the fix.

**Still outstanding:** upgrading from an older version (no earlier release exists, so the same version was installed again), Intel Macs, and importing and exporting files through the installed window while offline. With every network connection removed from the test computer, the full test suite passes, including a font download that drops halfway.

Linked tasks, measured on Linux x64 after `main` added subtasks: changing the first of 2,000 tasks in one chain took 141 seconds and now takes 0.02 seconds. 3,000 made-up plans with subtasks, milestones and working days give the same answers as before. This gain comes from JavaScript, not Rust.

## Computer language detection, 27 December 2026

Branch `feat/computer-language-2026-12-27`, made from main at `08e1c34b2ef4b4eb125932240bf3b6123a3bebc0`.

- **What it does:** the first start reads only the computer's own settings (Electron `app.getPreferredSystemLanguages()`, `app.getSystemLocale()`, `app.getLocale()` and `app.getLocaleCountryCode()`) and sets the menu, spelling, dictation and typing-font languages. No network request is made; the end-to-end check records every request the window makes that is not inside Brightdesk and expects none.
- **Offline:** the language packs, dictionaries, speech files and fonts it chooses from are all already on the computer. A font that would need a download is only named, never loaded.
- **Commands and results (Linux, Ubuntu 24.04.5 container, x86_64, Node.js 26.14.0, Electron from package-lock):**
  - `node --test tests/language-detection.test.js` — 17 of 17 passed. Without this change the file fails, because `src/language-detection.js` does not exist.
  - `npm test` — 505 tests: 482 passed, 0 failed, 23 skipped (the 4 end-to-end language checks, which need a display, and 19 that were skipped before).
  - `BRIGHTDESK_OFFLINE_E2E=1 xvfb-run -a npm run test:offline` — 5 of 5 passed, including the 4 language checks: German, Thai, Welsh and Arabic computers, with no requests outside the computer.
- **Windows and macOS:** outstanding until the Offline acceptance workflow on this pull request has run there. A test on Linux is not evidence for them.
- **Not yet done:** menus for the 59 catalogue languages that have no translation yet (marked "none yet" in the catalogue); the 33 translated menu packs are machine-made and marked as not yet checked by a native speaker; spelling for a language without a Brightdesk dictionary on Windows and Linux; dictation in languages without an offline speech model.

## Typing before the fonts are listed, 1 January 2027

Branch `fix/typing-before-fonts-2027-01-01`.

- **What went wrong:** the start-up waited for the list of fonts before it drew the work, so on a computer that is slow to list them there was nothing to type in.
- **What changed:** the language is set first, then the work is drawn, then the fonts are read. The work is not drawn again when they arrive, so typing is not interrupted.
- **Test:** `tests/slow-start.e2e.test.js` holds the list of fonts back and types meanwhile. It fails without the change and passes with it (Linux x86_64 container, Node.js 26.15.1).
- **Windows and macOS:** outstanding until the offline checks have run there with this change.

## Update checks send no identifier, 1 January 2027

- **What was wrong:** the update library adds a lasting random number for each computer to every update check, and Brightdesk Planner did not stop it. That breaks section 4 of the contract.
- **What changed:** every computer now sends the same word. `tests/update-privacy.test.js` runs the real library and reads the headers it would send.
- **Also:** the steps for getting past a macOS security warning are gone from the install window, the installer's last screen and the README (owner's decision, 1 January 2027).
- **Checked on Linux x86_64, Node.js 26.15.1.** An installed copy, Windows and macOS: outstanding.
