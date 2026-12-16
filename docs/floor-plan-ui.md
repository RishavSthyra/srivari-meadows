# Villa floor-plan selector

The homepage floor-plan section is a React component in `components/VillaPlans.jsx` with scoped styles in `components/VillaPlans.module.css`. All other homepage sections and enquiry/tracking logic are preserved.

## Brochure floor plans

All three villas now use their own drawings extracted from page 3 of the supplied `Srivari Meadows_Folder.pdf`. The original drawing pixels were preserved when adding the left information panel and PDF-verified compass. No AI-generated drawings are used. PNG masters and the deterministic composition/encoding scripts remain in `C:/Users/HP/Downloads/Srivari-floor-plans`.

The displayed sizes are East 300 sq.yd. / 4,254 sq.ft.; East Premium 350 sq.yd. / 4,800 sq.ft.; West 300 sq.yd. / 4,264 sq.ft. The owner corrected Premium's area to 4,800 sq.ft.; this overrides the brochure's 5,000 sq.ft. in both the image sidebar and website text. The drawings are unchanged.

Files under `public/images/floor-plans` use AVIF with 4:4:4 chroma and effort 6: full-size quality 65, 1800px and 900px quality 60. Full-size files are 154-165 KiB each; 1800px previews 59-64 KiB; 900px previews 22-23 KiB. Responsive srcset and lazy loading keep previews light; the full-size viewer image mounts only when opened. Original image dimensions preserve aspect ratio. Encoding is lossy, while the unmodified PNG masters remain available.

## Tab motion

One persistent, non-interactive pill slides behind the tab labels with a 280ms CSS transition. Its width and height follow the selected button; selection and ResizeObserver measurements handle responsive sizing and font changes. There are no per-frame React updates or animation dependencies. Interrupted transitions continue from their current position, and reduced-motion preferences disable the transitions. Keyboard navigation and a pre-hydration selected-tab fallback remain available.

## Verification

`npm test`, `npm run build`, and `npm run test:browser` exercise the selector at 320, 360, 390, 430, 768, 844, 1024, 1280, 1440, 1920 and 2560px, with portrait and landscape viewport heights. Checks include keyboard navigation, viewer/close-button viewport bounds, focus restoration, zoom, AVIF decoding, correct villa plans, brochure dimensions and page-wide horizontal overflow. Existing form/tracking tests still use intercepted requests only.

The redundant facing/floors caption is removed from both the section and viewer; descriptive image alt text remains. Mobile viewer controls and the enlarge action have 44px touch targets. Long contact email links wrap on narrow phones instead of widening the page.

Browser checks also verify persistent pill identity, alignment with each tab, intermediate slide/resize geometry, rapid selection changes and reduced-motion behavior.

The optional original migration comparison excludes the deliberately redesigned floor-plan section. It requires the original source directory (`SRIVARI_SOURCE_DIR`); when unavailable it is explicitly reported as skipped. `npm run verify:source` also requires that original directory.
