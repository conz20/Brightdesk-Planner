# Brightdesk Planner desktop installers

This repository builds desktop installers for **Brightdesk Planner** only. It does not build another Brightdesk product.

## Customer installation

Customers install Brightdesk Planner using the installer for their operating system. Node.js and Rust are development tools only; customers do not need either installed.

## Development and build tools

Use the exact Node.js version recorded in the repository's `.node-version` file. Keep it aligned with `package.json` under `engines.node`. The automated workflow pins the same Node.js version shown in `.node-version`. A workflow check verifies that this file matches the pin, and `npm run check:node` confirms the running version matches `package.json` under `engines.node`.

## Installer commands

Build on the operating system for which the installer is intended:

- Windows: `npm run dist:desktop:win`
- macOS: `npm run dist:desktop:mac`
- Linux: `npm run dist:desktop:linux`

After each build, run the matching verification command:

- Windows: `npm run verify:desktop:win`
- macOS: `npm run verify:desktop:mac`
- Linux: `npm run verify:desktop:linux`

The verification checks confirm the expected product-specific installer files are present, non-empty and have SHA-256 checksums.

## GitHub Actions

The normal product quality workflow handles pull-request and main-branch checks. The separate desktop installer workflow starts only when the repository owner dispatches it from `main` with `build_installers=true`. The default is `false` and skips every job. It runs quality checks on GitHub-hosted Ubuntu before the platform builds. A separate, explicitly requested build creates the six approved formats on GitHub-hosted Windows, macOS and Linux runners:

- Windows NSIS installer: `.exe`
- macOS: `.dmg`, `.pkg` and `.zip`
- Linux: `.AppImage` and `.deb`

Installer builds upload as temporary GitHub Actions artifacts. They are not automatically published as customer releases. Publishing is a separate owner-only action restricted to the `main` branch and requires the explicit release approval input after all three platform builds and verifications pass.

No self-hosted runner, personal computer, automatic release or paid runner is required by this workflow.
