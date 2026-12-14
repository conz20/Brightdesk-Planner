# Microsoft Fluent UI source acquisition — additional components

Source snapshot date: 2026-12-12  
Upstream: https://github.com/microsoft/fluentui/tree/master/packages/web-components/src  
Observed upstream package version: `@fluentui/web-components` 3.2.6  
Licence: MIT — original Microsoft licence retained at `src/vendor/microsoft/fluentui-web-components/LICENSE`.

Copied source groups include button, checkbox, dialog, text-input, textarea and dropdown components, with upstream component classes, base classes where present, options, CSS styles and HTML templates.

These are preserved source files, not yet connected to the live renderer. The TypeScript components depend on FAST and additional Fluent UI modules. Before runtime use, bring in the full local dependency closure, bundle locally, adapt to Brightdesk's original design system and pass accessibility and functional tests.

Keep Brightdesk branding, fonts, icons and artwork original. Exclude separately licensed Microsoft fonts/icons, OneDrive, cloud-drive storage, SharePoint storage, file sharing/sync, Microsoft Graph, account sign-in, external CDNs and remote document services. Any integration must work offline. Retain the upstream MIT notices.
