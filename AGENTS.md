# Brightdesk Planner project instructions

## Runtime
Use exactly Node.js **26.14.0 LTS**. Keep the version aligned across package.json, package-lock.json, .node-version, .nvmrc, .npmrc, the dev container and CI.

## Product identity
This repository builds **Brightdesk Planner** only. Use this exact name in customer-facing text, desktop installer names, release titles and documentation. The product opens directly into its own workspace; product switching is disabled.

## Approved Brightdesk range
The complete Brightdesk Office Suite contains exactly: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. This repository is for Brightdesk Planner; do not add another product here.

Outlook, OneDrive, Teams and all unapproved products are excluded.

## Engineering
Keep Electron responsible for the interface and application lifecycle. Use the shared safe Rust Node-API 8 engine for bounded source processing and vector operations. Preserve the JavaScript fallback. Rust must not add network access, telemetry, credentials or remote data upload.

Keep product data local by default. Preserve existing tests and licence notices. Do not change customer version 0.1.0 without approval.

## Desktop distribution
Build Windows, macOS and Linux desktop installers with the product-specific commands in package.json. Keep publishing disabled in ordinary build jobs. Never claim a platform is ready until its build, native engine, checksums and verification tests pass.

Do not publish a GitHub Release without explicit owner approval.

## Interface wording
Brightdesk-Localization holds the wording of every product. Add the words for new features here, in every file of `src/window-words/`; they reach Localization each day by themselves. Do not correct an existing translation here: correct it in Brightdesk-Localization, then run `npm run words:update` and the tests, and open a pull request.

## Offline-first and optional-online build requirement

This is a mandatory acceptance requirement for Brightdesk Planner, not an optional enhancement. Before changing startup, persistence, resource loading or network behaviour, read `docs/OFFLINE_FIRST_OPTIONAL_ONLINE_REQUIREMENTS.md` in full and follow it. The everyday workflows listed for Brightdesk Planner must work with networking disabled. The only approved product-runtime network purposes are official Brightdesk update checks and customer-directed acquisition of approved official language resources, and free fonts a customer chooses from the Brightdesk-Fonts catalogue. Keep customer content on the device, keep local data authoritative, and never introduce accounts, cloud sync, uploads, remote AI, telemetry, analytics or crash reporting. Connectivity loss may disable only the affected optional feature; it must not interrupt local work. Add and run the offline, connection-loss, reconnection and privacy/network-boundary tests in the local contract. Implement working behaviour rather than prototypes, and do not broaden this task into unrelated product changes.
