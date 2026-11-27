# Scholarship Desk

[Open the live app](https://arifhasnat3po.github.io/scholarship-desk/) · [Source repository](https://github.com/arifhasnat3po/scholarship-desk)

A simple personal scholarship shortlist, deadline calendar and application tracker. It is a static website: no build, npm install, account, API key or server is needed on GitHub Pages.

The research snapshot was refreshed on **27 November 2026**, with **28 routes** in the supplied dataset. Individual sources have their own check dates, including older visa evidence. The app updates date labels as time passes; it does not automatically research new calls or policies. The public site deploys from this repository's `main` branch and root directory.

## Install on Android

1. Open [Scholarship Desk](https://arifhasnat3po.github.io/scholarship-desk/) in **Chrome** on your phone.
2. Tap **Install app** and confirm. If installation help appears instead, use Chrome’s **⋮ → Add to Home screen → Install** (the wording can also be **Install app**).
3. Launch **Scholarships** from your home screen. It opens in its own app window.

Wait for **Available offline on this device** before disconnecting. The shortlist, research details, search, deadlines and local planner work offline. Official sources and application portals need internet. Offline access uses the last downloaded release, including its displayed research dates; it is not a live scholarship feed. The browser can remove cached files if device storage is low, so reconnect if needed.

When an update is ready, tap **Update app**. The app never reloads an open planner automatically. Your local progress stays in place through normal updates; use **Back up progress** before clearing site data or changing devices. This is an installable web app, with no APK download or Play Store account required.

Implementation follows the [MDN installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) and [Chrome installation-prompt guidance](https://web.dev/learn/pwa/installation-prompt). Installation options depend on your browser and device.

## Preview locally

Install Node.js 20 or newer, then open a terminal inside this folder:

```sh
node serve.mjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). To test a GitHub project-style address, open [http://127.0.0.1:4173/scholarship-desk/](http://127.0.0.1:4173/scholarship-desk/). Both addresses serve the same app files. The preview server listens only on your computer's loopback address and disables HTTP caching. The app's offline cache still applies: prepare a new offline release after edits and accept **Update app**, or use a fresh browser profile. Press **Ctrl+C** to stop it. If the port is occupied, use `node serve.mjs 4174`.

Use this preview instead of double-clicking `index.html`: browsers restrict loading module and JSON files through `file://`.

## Publish with GitHub Pages

1. Create a **public GitHub repository**, for example `scholarship-desk`.
2. Upload the **contents of this folder** to the repository's `main` branch. `index.html` must be at the repository root, alongside `app.mjs`, `styles.css`, `data/` and `.nojekyll`. Do not upload an extra enclosing `scholarship-desk` folder or only the ZIP.
3. Open the repository's **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select branch **main**, folder **/(root)**, then **Save**.
6. Wait for GitHub to finish deployment. Use the published link shown on the Pages settings screen, normally `https://YOUR-USERNAME.github.io/scholarship-desk/`.

Relative asset paths allow a different repository name too. The included `.nojekyll` file keeps deployment static. The local preview server is not run by GitHub Pages. Nothing is published merely by opening the app locally.

## Use the app

- **Shortlist:** search and filter by country, readiness, workload, visa access and fee; sort to find the next useful action.
- **Details:** open a route for funding, entry and English requirements, documents, application steps, Bangladesh visa notes and dated official sources. Copy its direct link to revisit it.
- **Deadlines:** review application rounds and supporting-document milestones. Export an `.ics` file to your calendar; this is a downloaded snapshot, not a live calendar subscription.
- **My applications:** save routes, update progress, complete preparation items and keep notes.
- **Backup:** export progress as JSON and import that backup to restore it or move to another browser/device.

Progress and notes use this browser's `localStorage`; they are not uploaded to GitHub or synced between devices. Private browsing, blocked storage, clearing site data or changing the website origin can remove or separate progress. Export a backup before moving from local preview to the published site. Keep backups private: they may contain your notes. Imported progress does not update the scholarship research.

## Understand the rankings

Priority combines academic fit, practical readiness, dates and Bangladesh visa access. **Workload describes the application process, not the chance of winning.** A local visa submission route does not guarantee a visa, an appointment or admission. Offshore processing does not by itself mean the applicant must travel abroad to apply.

University English admission, scholarship English rules and visa language requirements are separate checks. Funding and fee waivers can be competitive or conditional; rely on the final award/admission terms. Unknown fees are not zero. Historical rates and unannounced calls remain marked as such.

The public research data contains personal application assumptions, including an **IIUC degree, CGPA and IELTS details**, but no name or date of birth. Review these details before publishing a public repository. The IELTS test was taken on **7 November 2024**; do not treat its numerical score alone as current eligibility. Route-specific MOI policies, validity exceptions and visa conditions still matter.

## Update the research

Edit **`data/scholarships.json`**; ordinary research changes do not require app-code changes. Follow the existing record structure and retain each route's stable ID so saved application progress remains attached to the correct route.

When updating a route:

- Check the official programme, scholarship and visa sources separately and record their actual verification dates.
- Distinguish confirmed calls, recurring schedules and historical examples. Keep application, document and decision dates distinct; preserve exact published cutoff times and time zones.
- Preserve unknowns and conditional evidence. Revise readiness and priority if English, funding, programme eligibility or visa conditions change.
- Keep amounts with their currency, payment period and applicable year. Retain relevant source links and unresolved conditions.

After changing any app asset or research data, refresh the offline release fingerprint and run the checks from this folder (no packages need installing):

```sh
node scripts/refresh-offline.mjs
node --test tests/*.test.mjs
```

Then preview both local URLs, open the changed routes, check the deadlines, and try the filters on a narrow screen. Commit/upload all changed files **including `sw.js`** to `main`; GitHub Pages will redeploy. Existing installations check for updates when reopened or brought to the foreground. Tap **Update app** to load the new snapshot. The fingerprint test catches data or asset edits that have not been included in an offline release.

The service worker caches one complete release before activation. A failed download leaves the previous version available. Caches are scoped to this app’s directory, and external sites and application submissions are never cached by this app.
