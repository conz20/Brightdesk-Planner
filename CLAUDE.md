# Claude instructions — Brightdesk Planner

@AGENTS.md
@docs/OFFLINE_FIRST_OPTIONAL_ONLINE_REQUIREMENTS.md

For work on this product, the offline-first and optional-online contract is mandatory. Keep the work focused on that contract when it is the task. Inspect the actual implementation, make the required behaviour work end to end, and add automated tests for the offline path, connection loss, reconnection and network/privacy boundaries. Do not mark a requirement complete based on documentation or a prototype. Report any platform that has not been tested as outstanding.

## Application-local implementation and evidence

This is a standalone product repository. Work only in Brightdesk Planner. Brightdesk Suite is a separate task and must not be modified, used as a runtime dependency, or treated as the status authority for this app.

Read `docs/OFFLINE_FIRST_OPTIONAL_ONLINE_REQUIREMENTS.md` and `docs/OFFLINE_FIRST_IMPLEMENTATION_STATUS.md` before changing code.

- Implement and prove local plans, projects, task organisation, schedules, progress and recovery offline.
- Keep all project data local. Only official Brightdesk update checks and user-directed official language-resource acquisition may use the network.
- Preserve work during connection loss; restore optional features without restarting.
- Preserve the existing Rust N-API engine, JS fallback and platform packaging. Do not rewrite or duplicate the engine unnecessarily.
- Connect Rust to a real Planner local scheduling/aggregation workload only if benchmark evidence shows a meaningful benefit and the JS fallback remains equivalent.
- No remote embeddings, AI provider calls or network access from the Rust engine.
- Verify Rust format, Clippy, Cargo tests, Node/N-API tests and packaged native loading on Windows, macOS and Linux.
- Record exact commit, OS/version/architecture, commands, results, benchmark and reports in the local status file.
- Do not modify Brightdesk Suite or another application repository. Do not change unrelated features or toolchain pins.
