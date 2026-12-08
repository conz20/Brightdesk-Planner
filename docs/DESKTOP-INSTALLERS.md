# Brightdesk Planner desktop installers

This repository builds desktop installers for **Brightdesk Planner** only.

## Customer installation

Customers install Brightdesk Planner using the installer for their operating system. Node.js and Rust are development tools only; customers do not need either installed.

## Development and build tools

Use Node.js **26.14.0** and Rust **1.100.1** for development and automated checks. These versions are pinned in the package and the GitHub-hosted workflow.

## Installer commands

Build on the GitHub-hosted runner for the intended operating system:

- Windows: `npm run dist:desktop:win` (NSIS `.exe`)
- macOS: `npm run dist:desktop:mac` (`.dmg`, `.pkg`, `.zip`)
- Linux: `npm run dist:desktop:linux` (`.AppImage`, `.deb`)

Run the matching verification command after each build:

- Windows: `npm run verify:desktop:win`
- macOS: `npm run verify:desktop:mac`
- Linux: `npm run verify:desktop:linux`

Verification checks require all expected product-specific files to exist, be non-empty and have SHA-256 checksums.

## GitHub Actions

Pull requests and main-branch changes run quality checks on GitHub-hosted Ubuntu. Installer builds run only after an owner manually requests them from the Actions workflow on `main`. Windows, macOS and Linux are built on their matching GitHub-hosted runners. The completed installers are uploaded as temporary workflow artifacts.

Customer release publishing is separate, disabled by default and restricted to an owner-triggered run on `main`. It requires the explicit release approval input and all three platform builds to pass. No self-hosted runner or personal computer is required.
