# Project instructions

- Source: `../Srivarimeadows_web/public_html`. Never edit the original files.
- Preserve the site's content, design, responsive styles, interactions and URLs.
- Read relevant installed guides in `node_modules/next/dist/docs/` before Next.js changes.
- Keep document navigation: the migrated browser scripts initialize once after hydration.
- Test forms with intercepted requests only. Never send test leads to the live Google Sheet.
- Block Google tracking during browser tests; inspect dataLayer locally.
- Run `npm test`, `npm run build`, `npm run test:browser`, `npm run verify:source`.
