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
- Requested Google Ads tag **AW-18615233400** (legacy GTM removed).

`public/images` and `public/css` are byte-for-byte source copies. The original
frontend libraries and fonts have been downloaded to `public/vendor` without
changing their versions or styling. `scripts/vendor-manifest.json` maps each
original dependency URL to its local copy. Google Maps and the original remote
Banquet Hall image still use their source URLs.

## Forms and Google Sheets

Both forms now POST to `/api/leads`. The Next.js server validates the fields and
forwards them to the configured Apps Script web app using a server-only secret.
The receiver in `integrations/google-apps-script/Code.gs` saves to **Sheet1** in
the supplied Srivari Meadows spreadsheet (`1k4HsUWZuWoeDS_oa57i-ei6YIkcO3JxPYRovQ_W4LmA`).
Columns include the UTC timestamp, lead ID, name, email, mobile, villa preference,
form source and eight UTM fields. It does not send email notifications.

Required private environment variables (local `.env`/`.env.local`, and separately
in your hosting project's environment settings):

```text
WEBAPP_URL=https://script.google.com/.../exec
LEADS_SHARED_SECRET=<copy from Apps Script Project Settings > Script properties>
```

`GOOGLE_APPS_SCRIPT_URL` is also supported and takes precedence over `WEBAPP_URL`.
`DEPLOYMENT_ID` is not required at runtime. Never prefix these variables with
`NEXT_PUBLIC_`, commit them, or put the secret in browser JavaScript. Redeploy the
hosting project after setting its environment variables; local `.env` is ignored
by Git and will not be uploaded.

Only an explicit `ok: true` response with the matching lead ID permits the redirect
to `/thankyou.html`. Errors keep entered values visible and restore the submit
button. Retries of the same unchanged form retain their lead ID for deduplication;
editing the form or reloading the page starts a new submission. The receiver stores
literal text to prevent submitted values from executing as spreadsheet formulas.

The endpoint checks origin, input lengths, format and a 16 KB request limit. This
is not a CAPTCHA or distributed anti-spam system; configure hosting rate limits
if bot traffic becomes a problem. No real test leads have been submitted. The web
app health response was checked, but live persistence and Ads receipt still need
verification after deployment. Do not run unmocked form tests against production.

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

The conversion fires only on `/thankyou.html` after the server verifies a signed,
short-lived HttpOnly receipt issued following a confirmed save. Confirmation clears
the cookie, so direct visits and normal reloads do not convert. React Strict Mode
shares one confirmation request. The lead ID is passed as `transaction_id` for
Ads deduplication if the same save is retried. Failed saves never issue a receipt.
The receipt is not a lead-data cookie: it contains only a random ID and expiry.
Both websites intentionally report to the same conversion action.

The original Srivari GTM loader and all three noscript iframe fallbacks have been
removed. Only the requested Ads tag is loaded directly by the site. Existing
confirmed-save conversion tracking is preserved. After deployment, check Google
Tag Assistant for any additional destinations configured within Google's tag settings.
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
If the original reference folder is not next to this checkout, set
`SRIVARI_SOURCE_DIR` to its `public_html` folder before running browser/source checks.
Browser tests run the real Next.js API routes and cookies, with Apps Script mocked
by a test-process-only preload and Google tracking blocked in the browser. They
cover failed saves, retries, a lost response after saving, and thank-you reloads.
No real leads or conversions are sent. Screenshots and results are in ignored
`test-results/`.

`scripts/migrate.mjs` records the mechanical conversion. Do not rerun it after
manually editing generated layouts/pages: it regenerates those files.

The initial website was pushed to GitHub. The new lead integration must be pushed
and deployed separately, with the private environment variables configured on the
host, before production uses it.
