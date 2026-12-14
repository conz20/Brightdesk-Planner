# Microsoft Fluent UI Web Components — upstream provenance

- Repository: https://github.com/microsoft/fluentui
- Component package: `@fluentui/web-components`
- Package version observed in the upstream package manifest: `3.2.6`
- Source revision copied: `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`
- Revision date: 2026-12-11
- Licence: MIT; see `LICENSE` in this folder.
- Upstream package folder: https://github.com/microsoft/fluentui/tree/e94c027c56db4f2b5596fdcec57a2f7486c27ef0/packages/web-components

## Component families preserved

- button
- checkbox
- dialog
- menu
- menu-item
- text-input

The copied source files are kept in their original component folders. They have not been wired into Brightdesk runtime. The source depends on FAST, Fluent UI shared patterns, tokens and other modules. Integrate only after vendoring the complete local dependency closure, adding all dependency notices, adapting the theme to Brightdesk's own branding, and passing accessibility and product tests.

No Microsoft CDN, account, cloud API or remote runtime connection is used.


## Additional source files copied — 12 December 2026

Commit: https://github.com/conz20/Brightdesk-Planner/commit/ad95e7a90059083cdf10b285f021b3e1d6cfb465

Nineteen further files were copied from the exact pinned upstream source revision. The files are byte-for-byte Git blob matches with the same 19 files already preserved in the To Do source import.

The additions provide the shared Fluent UI registration, patterns, helper utilities and design-token references needed by the selected **button** and **checkbox** source families, plus each component's definition, TypeScript styles, TypeScript template and registration entry point. The existing MIT notice is retained.

The branch also includes `tests/fluentui-source-closure.test.js`, which checks pilot source presence, MIT notice retention, local relative-import resolution and the selected pilot's external import boundary (`@microsoft/fast-element`).

This is still source intake, not runtime integration. Planner has not yet pinned/locked `@microsoft/fast-element`, compiled or bundled these components, mapped Fluent tokens to Brightdesk tokens, or loaded the controls from the Electron renderer. The other copied Fluent UI component families need separate closure audits before use.
