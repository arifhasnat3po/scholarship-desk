# Verification — 28 November 2026

This release contains 28 researched routes: 6 prepare-first priorities, 13 conditional shortlist options, 2 calls to monitor and 7 held options. Each record has official sources with individual check dates. Research is a dated snapshot; the app does not fetch scholarship updates automatically.

## Checks completed

- 15 Node tests passed for deadline cutoffs, exact opening times, Bangladesh date conversion, application-versus-document events, future rounds, filtering, safe backup parsing, calendar output, privacy and research-data invariants.
- Chrome desktop and 390-pixel mobile checks passed, with no JavaScript page errors or horizontal overflow.
- Root URLs and `/scholarship-desk/` project subpaths both loaded successfully.
- Search, combined filters, empty states, reset, details, Escape, keyboard focus restoration and deep links worked.
- Status, checklist and notes survived reload. Notes containing HTML stayed plain text.
- JSON backup export and restore, calendar download and cross-tab progress synchronization passed.
- A second review checked Asia data and identified a Dalian English-guide link, which was corrected to the current English-taught master's guide.

## Android web app update — 28 November 2026

- All **19 Node tests** passed, including the release fingerprint, project-relative Android manifest, real icon dimensions, full offline shell/data and service-worker scope isolation.
- Regular Chrome reported **zero installability errors** and no manifest errors. Pixel 7 emulation (412 × 839 CSS pixels) passed without horizontal overflow or JavaScript page errors; the existing desktop and 390-pixel regression checks also passed.
- With network requests blocked, reload and home-screen-style query/hash navigation loaded all 28 records. Search, details, notes, status, checklists and backup download worked offline.
- The deferred install action, fallback installation guide, focus return and installed-state button behavior were checked. Native installation on a physical Android phone was not performed.
- An independent Chrome lifecycle check confirmed first installation does not reload the page, updates wait for the user, progress survives accepted updates, other open tabs keep their work, and unrelated caches are preserved.
- A deliberately failed update download retained the previous complete release offline. When browser storage was blocked, cancelling the update warning preserved session-only notes for backup.

The research snapshot remains **27 November 2026**. This release adds Android installation and offline access; it does not change the research or its priorities.

## Practical limits

The app cannot guarantee eligibility, funding, appointments or visa approval. Conditional and historical terms remain labelled. Application effort describes work, not selection probability. An exact cutoff is displayed only where verified; otherwise apply early and follow the official portal.

Progress is stored locally in your browser. Use a private JSON backup when moving from the preview to GitHub Pages or between devices. The source is published at https://github.com/arifhasnat3po/scholarship-desk, with public GitHub Pages configured for the `main` branch root directory.
