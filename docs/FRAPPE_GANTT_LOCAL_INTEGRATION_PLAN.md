# Frappe Gantt local integration plan

## Purpose and scope

Use the pinned Frappe Gantt source and package distribution as a local, read-only timeline visualisation for Brightdesk Planner. Frappe Gantt is a view layer only. Brightdesk Planner owns the plan, bucket, task, date, progress and local persistence data models.

## Pinned upstream source

- Upstream repository: https://github.com/frappe/gantt
- Package: \`frappe-gantt\`
- Version: \`1.2.2\`
- Source commit: \`5c83708d300a99d9142edea0d4d52f421e3a2e68\`
- Licence: MIT; preserve \`src/vendor/frappe-gantt/LICENSE.txt\`.
- Exact source file paths and Git blob hashes: \`src/vendor/frappe-gantt/UPSTREAM.json\`.
- The 9 JavaScript/CSS source files and the MIT licence file were compared with their upstream Git blob hashes: **10/10 exact matches**.

## Pinned browser distribution

The exact npm package is pinned in both \`package.json\` and \`package-lock.json\` as a production dependency:

- Package: \`frappe-gantt@1.2.2\`.
- Resolved tarball: \`https://registry.npmjs.org/frappe-gantt/-/frappe-gantt-1.2.2.tgz\`.
- npm integrity: \`sha512-1+uPNRa92LBIeKiZCVhJMiGIifJk5ONaoerXI8eBREXWRZGGoTJR5ATpMpsnAQcyBA6Gnq5wIht4eL+e4eHMBA==\`.
- Licence: MIT.
- Runtime dependencies: none.
- Browser distribution: \`dist/frappe-gantt.umd.js\`.
- Stylesheet: \`dist/frappe-gantt.css\`.

The distribution provenance and integrity hash are also recorded in \`src/vendor/frappe-gantt/UPSTREAM.json\`. The MIT licence is retained alongside the original source snapshot and is included in the generated dependency notices after installation.

## Planner schedule data contract

Planner tasks support optional \`startDate\` and \`endDate\` fields:
- Both fields may be empty for unscheduled tasks.
- When scheduled, both must be valid ISO calendar dates (\`YYYY-MM-DD\`).
- \`endDate\` must be on or after \`startDate\`.
- Keep \`dueDate\` as a separate deadline; it is not automatically a start or end date.
- Existing saved plans without these fields remain valid. Legacy tasks remain unscheduled and are not assigned fabricated dates.

Validation is in \`src/planner-service.js\` and covered by \`tests/planner-service.test.js\`.

## Implemented Brightdesk schedule integration

\`BrightdeskPlannerService.toGanttTasks(plan)\` returns fresh chart records for explicitly scheduled tasks only. It maps:
- Brightdesk task ID to Gantt \`id\`
- task title to Gantt \`name\`
- explicit schedule dates to Gantt \`start\` and \`end\`
- \`not-started\`, \`in-progress\`, \`completed\` to display values 0, 50, 100

The progress mapping is a stage indicator, not a user-entered percentage. No task dependencies are invented. The adapter returns copied display records, so the chart cannot mutate the saved Brightdesk task objects.

The Planner task form includes optional start/end date inputs. Each task card has a keyboard-operable schedule dialog to set, change or clear the date pair. The existing \`dueDate\` field remains separate.

## Implemented local timeline view

The Planner board has a **Show timeline** control with Day, Week, Month and Year scales. The view:
- loads the UMD script from \`../node_modules/frappe-gantt/dist/frappe-gantt.umd.js\` only when opened;
- loads the stylesheet from \`../node_modules/frappe-gantt/dist/frappe-gantt.css\`;
- makes no CDN or other network request;
- passes detached adapter records to the chart;
- sets \`readonly\`, \`readonly_dates\` and \`readonly_progress\`;
- escapes task titles before the chart's HTML rendering;
- lists unscheduled tasks separately;
- leaves all task edits to Brightdesk's own forms and service.

Planner's Electron main process uses \`BrowserWindow.loadFile()\`, \`sandbox: true\`, \`nodeIntegration: false\` and a restrictive Content Security Policy. The app therefore uses the classic local UMD script rather than attempting direct ESM imports from a \`file://\` page. The package's production dependency is included in the packaged app by electron-builder; its exact lock entry and MIT notice are retained.

## Remaining verification

1. Run the full repository tests and lockfile verification against the new package.
2. Confirm the MIT package appears in the generated \`THIRD_PARTY_NOTICES.md\` and the dependency vulnerability audit remains clean.
3. Build a packaged Electron app and verify the asar contains the UMD distribution, stylesheet, package manifest and licence.
4. Launch the packaged app with network access disabled. Confirm the chart appears, theme assets load locally and there are no external requests or CSP violations.
5. Test scheduled/unscheduled tasks, view changes, empty plans, keyboard use, screen-reader labels, reduced motion, local persistence and safe handling of HTML-like task titles.
6. Complete Windows, macOS and Linux native package verification before calling the feature release-ready.

## Current status

**Source, pinned package, schedule model, date editor and local timeline wiring are in the PR.** The 10 upstream source/licence blob hashes match. The package is pinned with its npm integrity hash and MIT licence in the lockfile. The timeline uses the local UMD distribution only when opened and is read-only. The latest CI run passed the full app suite, Rust/native checks, release configuration, dependency audit and licence verification. Actual platform installer jobs were skipped, so packaged-app/offline runtime verification remains outstanding.
