# Srivari Meadows — Next.js

Migrated from **`../Srivarimeadows_web/public_html`**, the actual Srivari Meadows
villa website. This project is separate from the earlier Varaprasad migration.
The original source is not modified.

## Run

```powershell
cd C:\Users\HP\Downloads\Srivarimeadows-nextjs
npm install
npm run dev
```

Open **http://localhost:3005**. This project's default port is deliberately 3005
to distinguish it from the other local projects on ports 3000 and 3001.

```powershell
npm run build
npm start
```

Node.js 20.9+ is required. Tested with Node 24 and Next.js 16.5.1.

## Preserved

- Homepage, `/privacy-policy.html` and `/thankyou.html` are server-rendered React
  pages, not embedded HTML or iframes. `/index.html` remains supported.
- Original text, branding, imagery, CSS, responsive breakpoints, inline privacy
  and thank-you styles, metadata, canonical URLs, and external links.
- Gallery/hero Swiper, GLightbox, floor-plan tabs, Bootstrap accordion/modal,
  mobile menus, custom cursors, scroll reveals, parallax and back-to-top.
- Clean section links such as `/gallery`, `/features` and `/specifications`,
  including direct visits and reloads (replacing the original Apache rewrites).
- Enquiry modal and sticky callback form, validation, UTM fields and redirects.
- Original Google Tag Manager container **GTM-PKZPFWBT**.

`public/images` and `public/css` are byte-for-byte source copies. The original
frontend libraries and fonts have been downloaded to `public/vendor` without
changing their versions or styling. `scripts/vendor-manifest.json` maps each
original dependency URL to its local copy. Google Maps and the original remote
Banquet Hall image still use their source URLs.

## Forms and existing limitations

Both forms continue posting directly to the **same Google Apps Script URL** in
`public/js/cores.js`. The payload and the original `no-cors` transport are retained;
this migration does not introduce a new database or email-delivery service.

**Important:** The original code redirects to `thankyou.html` in `.finally()`.
That means it redirects even if the request fails, and `no-cors` cannot confirm
that Google Sheets accepted the lead. This existing behavior is preserved, not
presented as guaranteed delivery. Live Sheets delivery has not been tested.

Two harmless source issues are handled: the thank-you page's nonexistent
`../css/styles.css` link is omitted (its inline styles remain unchanged), and
the privacy script's nonexistent enquiry form is null-checked. The shared
script's window-load hook also handles post-hydration loading so direct section
links continue to scroll correctly.

## Google Ads

The same Ads identifiers requested for the previous website are installed:

- Sitewide Google tag: **AW-18615233400**.
- Thank-you conversion: **AW-18615233400/o6mtCPnp1sUdEPjWt6xF**.
- Fixed value: **1.0 INR**.

The conversion fires only on `/thankyou.html`, once per document load, with
initialization queued before the event. React Strict Mode does not duplicate
it. Direct visits/reloads of that page also count, as in the supplied page-load
snippet. Both websites intentionally report to the same conversion action.

The original Srivari GTM container is preserved, not replaced with the unrelated
container IDs from the other site. After deployment, check Google Tag Assistant
and the GTM container for any separately configured duplicate conversion event.
Local tests verify the queued commands, not live receipt in the Google Ads account.

## Structure and checks

Each page has its own App Router root-layout group to preserve its original
head styles and body classes. `SiteRuntime` loads the original interactions
after hydration, once per document. Ordinary anchors intentionally retain the
original document-navigation lifecycle.

```powershell
npm test
npm run build
npm run test:browser
npm run verify:source
npm audit
```

Browser checks require Chrome at its standard Windows location and free ports
3016/3017. They compare all three pages at 390, 768 and 1440 pixels, test forms,
UTMs, menus, floor plans, gallery/lightbox, accordions and clean section routes.
All form and tracking requests are intercepted: no real leads or conversions
are sent. Screenshots and results are in ignored `test-results/`.

`scripts/migrate.mjs` records the mechanical conversion. Do not rerun it after
manually editing generated layouts/pages: it regenerates those files.

This is a local project; it has not been pushed to GitHub or deployed.
