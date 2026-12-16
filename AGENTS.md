# Project instructions

- Source: `../Srivarimeadows_web/public_html`. Never edit the original files.
- Preserve the site's content, design, responsive styles, interactions and URLs.
- Read relevant installed guides in `node_modules/next/dist/docs/` before Next.js changes.
- Keep document navigation: the migrated browser scripts initialize once after hydration.
- Test forms with intercepted requests only. Never send test leads to the live Google Sheet.
- Block Google tracking during browser tests; inspect dataLayer locally.
- Run `npm test`, `npm run build`, `npm run test:browser`, `npm run verify:source`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
