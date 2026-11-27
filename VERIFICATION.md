# Verification — 27 November 2026

This release contains 28 researched routes: 6 prepare-first priorities, 13 conditional shortlist options, 2 calls to monitor and 7 held options. Each record has official sources with individual check dates. Research is a dated snapshot; the app does not fetch scholarship updates automatically.

## Checks completed

- 15 Node tests passed for deadline cutoffs, exact opening times, Bangladesh date conversion, application-versus-document events, future rounds, filtering, safe backup parsing, calendar output, privacy and research-data invariants.
- Chrome desktop and 390-pixel mobile checks passed, with no JavaScript page errors or horizontal overflow.
- Root URLs and `/scholarship-desk/` project subpaths both loaded successfully.
- Search, combined filters, empty states, reset, details, Escape, keyboard focus restoration and deep links worked.
- Status, checklist and notes survived reload. Notes containing HTML stayed plain text.
- JSON backup export and restore, calendar download and cross-tab progress synchronization passed.
- A second review checked Asia data and identified a Dalian English-guide link, which was corrected to the current English-taught master's guide.

## Practical limits

The app cannot guarantee eligibility, funding, appointments or visa approval. Conditional and historical terms remain labelled. Application effort describes work, not selection probability. An exact cutoff is displayed only where verified; otherwise apply early and follow the official portal.

Progress is stored locally in your browser. Use a private JSON backup when moving from the preview to GitHub Pages or between devices. The source is published at https://github.com/arifhasnat3po/scholarship-desk, with public GitHub Pages configured for the `main` branch root directory.
