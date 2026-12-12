# Frappe Gantt local integration plan

## Purpose and scope

Use the pinned Frappe Gantt source as a local timeline visualisation for Brightdesk Planner. Frappe Gantt must remain a view layer. Brightdesk Planner continues to own plans, buckets, tasks, dates, progress and local persistence.

This document records the next engineering steps. The current PR is source intake only; it does not add a working timeline feature.

## Pinned upstream evidence

- Upstream repository: https://github.com/frappe/gantt
- Package: `frappe-gantt`
- Version: `1.2.2`
- Source commit: `5c83708d300a99d9142edea0d4d52f421e3a2e68`
- Licence: MIT; preserve `src/vendor/frappe-gantt/LICENSE.txt`.
- Source paths and Git blob identifiers are recorded in `src/vendor/frappe-gantt/UPSTREAM.json`.

The package manifest at the pinned commit declares ESM as its package type and exposes:
- ESM entry: `dist/frappe-gantt.es.js`
- Browser/CommonJS distribution: `dist/frappe-gantt.umd.js`
- Stylesheet: `dist/frappe-gantt.css`

The manifest lists no runtime dependencies. The built distribution is a package artifact, not part of the source files currently preserved in this PR. The upstream source entry imports extensionless JavaScript modules and imports CSS from JavaScript, so the raw entry file cannot be loaded directly by the current classic-script renderer.

## Current Planner data model

The existing task shape includes a title, bucket, priority, categorical progress, optional `dueDate`, description, assignee and labels. It does not include a scheduled start date or scheduled end date.

A Gantt bar needs an explicit start and end. The integration must not invent a start date from task creation time or treat an optional due date as a complete schedule.

## Proposed data contract

Add optional `startDate` and `endDate` fields to Planner tasks:
- Both fields may be empty for unscheduled tasks.
- When scheduled, both must be valid ISO calendar dates (`YYYY-MM-DD`).
- `endDate` must be on or after `startDate`.
- Keep `dueDate` as a separate deadline field; it is not automatically a start or end date.
- Existing saved plans without these fields remain valid and load unchanged.
- Unscheduled tasks remain visible on the board and in an explicit unscheduled section of the timeline view.

Create a pure adapter that returns fresh Gantt task objects from a plan. It should map Brightdesk task IDs/titles/dates and categorical progress to the shape Frappe expects. A possible presentation mapping is `not-started → 0`, `in-progress → 50`, `completed → 100`; this is a stage indicator, not a user-entered percentage. Do not invent dependencies: Brightdesk tasks currently have no dependency relationship in the data model.

The Frappe Gantt source normalizes and mutates task objects during setup (for example, adding parsed date and index fields). Always pass copies from the adapter, never the persisted Brightdesk objects.

## Local runtime integration sequence

1. Acquire the exact `frappe-gantt@1.2.2` package distribution and verify it corresponds to the pinned source commit. Preserve the MIT notice and package provenance.
2. Keep the JavaScript distribution and CSS under the app's local `src/vendor/frappe-gantt/` path. Do not use a CDN, dynamic remote import or runtime package download.
3. Load the local browser distribution and stylesheet through the existing Electron renderer and strict Content Security Policy. Confirm no external network request occurs.
4. Extend the task editor with explicit start and end date fields. Retain optional due date as a separate deadline.
5. Add a timeline view that uses the pure adapter and does not modify stored tasks when the Gantt chart renders, refreshes or changes view mode.
6. Decide and test how Gantt drag/resize callbacks update the Brightdesk task dates. Save through `BrightdeskPlannerService.updateTask`; never let the chart become the source of truth.
7. Add tests for valid and invalid date ranges, old saved plans, scheduled/unscheduled tasks, copy isolation, date-change persistence, empty plans and offline asset loading.
8. Run `npm test`, `npm run verify:licenses`, release preflight and platform-specific package checks. A source-level test is not a native installer test.

## Acceptance checks

- Existing task records remain compatible and do not receive fabricated dates.
- The board and task model continue working when a task is unscheduled.
- Gantt receives only copied, date-valid records.
- Timeline changes update the Brightdesk model via the existing service.
- All JavaScript, CSS and notices are bundled locally; no remote service is needed.
- Brightdesk visual styling, product name, colours, icons and fonts remain Brightdesk-owned.
- The MIT notice and all package notices are included.
- Runtime, test and packaged Electron checks pass before the timeline is described as complete.

## Current status

**Not integrated yet.** The MIT source snapshot and provenance are present. The published browser distribution, explicit schedule fields, task editor, timeline adapter, renderer wiring and packaged offline verification remain to be completed.
