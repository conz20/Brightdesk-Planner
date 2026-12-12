# Frappe Gantt local integration plan

## Purpose and scope

Use the pinned Frappe Gantt source as a local timeline visualisation for Brightdesk Planner. Frappe Gantt must remain a view layer. Brightdesk Planner continues to own plans, buckets, tasks, dates, progress and local persistence.

The product has completed the schedule data-model/adapter step and exposes schedule-date entry and editing on the Planner board. The Gantt source is not loaded by the renderer and no user-visible timeline chart is claimed.

## Pinned upstream evidence

- Upstream repository: https://github.com/frappe/gantt
- Package: \`frappe-gantt\`
- Version: \`1.2.2\`
- Source commit: \`5c83708d300a99d9142edea0d4d52f421e3a2e68\`
- Licence: MIT; preserve \`src/vendor/frappe-gantt/LICENSE.txt\`.
- Source paths and Git blob identifiers are recorded in \`src/vendor/frappe-gantt/UPSTREAM.json\`.

The package manifest at the pinned commit declares ESM as its package type and exposes:
- ESM entry: \`dist/frappe-gantt.es.js\`
- Browser/CommonJS distribution: \`dist/frappe-gantt.umd.js\`
- Stylesheet: \`dist/frappe-gantt.css\`

The manifest lists no runtime dependencies. The built distribution is a package artifact, not part of the source files currently preserved in this PR. The upstream source entry uses extensionless relative JavaScript imports and imports CSS from JavaScript, so it needs a build/bundle step. In addition, Planner's Electron main process opens the renderer using `BrowserWindow.loadFile()` with `sandbox: true`, `nodeIntegration: false` and a restrictive Content Security Policy. Direct `import()` of separate local ESM files from this `file://` renderer has not been validated and must not be assumed to work.

## Planner schedule data contract

Planner tasks now support optional \`startDate\` and \`endDate\` fields:
- Both fields may be empty for unscheduled tasks.
- When scheduled, both must be valid ISO calendar dates (\`YYYY-MM-DD\`).
- \`endDate\` must be on or after \`startDate\`.
- Keep \`dueDate\` as a separate deadline field; it is not automatically a start or end date.
- Existing saved plans without these fields remain valid. Legacy tasks are treated as unscheduled and are not assigned fabricated dates.

The validation is in \`src/planner-service.js\` and is covered by \`tests/planner-service.test.js\`.

## Implemented Gantt adapter groundwork

\`BrightdeskPlannerService.toGanttTasks(plan)\` returns fresh records only for tasks with an explicit start/end pair. It maps:
- Brightdesk task ID to Gantt \`id\`
- Brightdesk task title to Gantt \`name\`
- explicit schedule dates to Gantt \`start\` and \`end\`
- \`not-started\`, \`in-progress\`, \`completed\` to display values 0, 50, 100 respectively

This progress mapping is a visual stage indicator, not a user-entered percentage. The adapter does not invent task dependencies. It returns copied display records so Gantt cannot mutate the saved Brightdesk task data. Invalid or incomplete scheduled date pairs are rejected.

The test suite covers optional dates, invalid pairs, date order, legacy records, progress mapping and adapter immutability. The focused service test run completed locally with 10 passing tests.

## Remaining local runtime integration sequence

1. Acquire the exact \`frappe-gantt@1.2.2\` package distribution and verify it corresponds to the pinned source commit. Preserve the MIT notice and package provenance.
2. Keep the JavaScript distribution and CSS under the app's local \`src/vendor/frappe-gantt/\` path. Do not use a CDN, dynamic remote import or runtime package download.
3. Load the local browser distribution and stylesheet through the existing Electron renderer and strict Content Security Policy. Confirm no external network request occurs.
4. Extend the task editor with explicit start and end date fields. Retain optional due date as a separate deadline. Existing tasks remain unscheduled until the user enters dates.
5. Add a timeline view that uses \`BrightdeskPlannerService.toGanttTasks\` and an explicit unscheduled-task section. The board must continue to show every task.
6. Decide and test how Gantt drag/resize callbacks update Brightdesk task dates. Save through \`BrightdeskPlannerService.updateTask\`; never let the chart become the source of truth.
7. Add UI tests for date entry/editing, scheduled/unscheduled tasks, date-change persistence, empty plans, keyboard accessibility and offline asset loading.
8. Run the full \`npm test\` suite, \`npm run verify:licenses\`, release preflight and platform-specific package checks. A source-level test is not a native installer test.

## Acceptance checks

- Existing task records remain compatible and do not receive fabricated dates.
- The board and task model continue working when a task is unscheduled.
- Gantt receives only copied, date-valid records from the adapter.
- Timeline changes update the Brightdesk model via the existing service.
- All JavaScript, CSS and notices are bundled locally; no remote service is needed.
- Brightdesk visual styling, product name, colours, icons and fonts remain Brightdesk-owned.
- The MIT notice and all package notices are included.
- Runtime, test and packaged Electron checks pass before the timeline is described as complete.

## Current status

**Data model and adapter groundwork implemented; timeline not yet integrated.** Optional schedule dates, strict pair validation, legacy-task compatibility and a copy-safe Gantt adapter are in \`src/planner-service.js\`. Their focused test file currently contains 10 passing tests in a local Node test run. The published browser distribution, timeline UI, user-editable schedule fields, renderer wiring, full-suite CI verification and packaged offline verification remain outstanding.
