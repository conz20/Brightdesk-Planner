# Local Planner background operations

> **Status:** Product implementation brief. This does not replace or claim implementation of Planner's own task model.

## Scope

Brightdesk Planner owns projects, plans, buckets, task relationships, dates, progress and board state. A separate local background-work record may track long-running file operations without becoming a second task system.

## Candidate operations

- Import a project or task list from an explicitly selected local file.
- Validate identifiers, relationships, dates, references and supported fields before applying an import.
- Export a project snapshot with clear handling of unsupported fields.
- Process large board or project operations without blocking the editor.
- Report stage and progress; allow cancellation before a safe commit point.
- Recover an interrupted import/export from a validated checkpoint or ask the user to retry.

## Boundaries

User-visible Planner tasks remain Planner data. Background-work metadata is only for the implementation lifecycle of a local operation. No cloud job service, external scheduler, account, remote notification provider or automatic URL fetching is introduced.

## Acceptance checks

Test invalid task references, duplicate identifiers, malformed dates, import preview, rollback, cancellation, restart recovery and export portability.