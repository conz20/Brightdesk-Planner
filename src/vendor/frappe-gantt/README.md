# Frappe Gantt source snapshot

This directory contains a verbatim source snapshot of [Frappe Gantt](https://github.com/frappe/gantt), version **1.2.2**.

- Upstream repository: https://github.com/frappe/gantt
- Upstream branch at intake: `master`
- Upstream commit: `5c83708d300a99d9142edea0d4d52f421e3a2e68`
- Licence: MIT; see [LICENSE.txt](LICENSE.txt).
- Exact upstream source paths and Git blob hashes: [UPSTREAM.json](UPSTREAM.json).
- Brightdesk integration plan: [FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md](../../../docs/FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md).

## What this code provides

Frappe Gantt is a browser-side SVG Gantt chart component for drawing task timelines, progress bars, date scales and task dependencies. It is a visualisation component only. Brightdesk Planner continues to own its plan, bucket, task, date and persistence data models.

## Brightdesk integration status

**Source intake plus schedule-entry groundwork — Gantt itself is not connected to the Planner interface.** Planner now has optional validated schedule date fields and a copy-safe adapter in `src/planner-service.js`, with date-entry controls and a native schedule-edit dialog in `src/planner-workspace.js`. The Gantt library itself is not loaded by the renderer; the timeline view and local browser distribution remain outstanding.

The upstream entry module uses extensionless relative JavaScript imports and imports CSS from JavaScript. Planner's Electron main process uses `BrowserWindow.loadFile()` with a sandboxed renderer and restrictive Content Security Policy. Direct local ESM `import()` from that `file://` page has not been validated and is deliberately not used. The next integration must use the verified UMD browser distribution and local stylesheet as a classic script, or another equally secure tested local bundle. Do not load it from a CDN or weaken Electron security settings.

The source snapshot is included in the product's existing `src/**/*` package file set. The original upstream licence is included alongside the source. Brightdesk's original names, icons, fonts and interface remain unchanged.

## Import boundaries

- Keep the upstream source files intact unless a later reviewed integration requires a documented patch.
- Preserve the full MIT notice in `LICENSE.txt`.
- Do not copy Frappe logos, promotional images, product artwork or brand marks.
- Record any subsequent changes and the exact source-to-local mapping in `UPSTREAM.json`.
- Run focused Planner tests, licence verification and offline package checks when the feature is integrated.
