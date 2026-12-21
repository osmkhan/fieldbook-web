# FieldBook — Maize hybrid yield trials

A phone app for recording Data Agro's maize hybrid yield trials in the field,
replacing the paper sheets. Works offline and installs to the home screen.

**Open it:** https://osmkhan.github.io/fieldbook-web/

## Installing on an Android phone

1. Open the link above in Chrome.
2. Tap the **⋮** menu → **Add to Home screen** (or accept the "Install app" prompt).
3. Open it from the home-screen icon. After the first open it works with no signal.

## How it works

1. **New trial:** season, site, sowing date and plot layout (rows, row length,
   row and plant spacing). The layout gives each plot's area and full stand.
2. **Set up plots:** list the hybrids once and mark the checks. The app lays out
   every rep as Rep 1 = 101, 102… and Rep 2 = 201… (optionally randomised from
   Rep 2 on).
3. **Record:** pick the fields for this round and walk the plots. "Due now" is
   suggested from days since sowing, or days since harvest once harvested.
4. **Results:** hybrids are ranked by grain yield (t/ha and maund/acre) against
   the checks.

One value per plot, eleven fields in season order: anthesis and silking dates;
plant and ear height; lodged plants; plants and ears harvested; field weight,
grain moisture and a shelling sample (ear and grain weight), taken 10–20 days
after harvest; plus a remark. The field definitions are in `src/db/fields.js`.

The app calculates the rest (`src/lib/calc.js`):
- days to anthesis and silking, and the gap between them;
- shelling % and cob weight;
- ears per plant, lodging % and stand %;
- yield corrected to a standard moisture (15% by default), using each plot's
  own shelling sample rather than an assumed 80%.

NA is recorded separately from "not measured yet".

## Where the data lives

Entirely on the phone, in the browser's IndexedDB. Nothing is uploaded anywhere and
there is no account. Export to CSV or Excel from the trial screen to get it off the
device — do that before clearing browser data or changing phones.

## Running it locally

```bash
npm install
npm run dev
```

Build: `npm run build` (output in `dist/`).

## Deploying

Every push to `main`, including merging a pull request, rebuilds the app and
publishes it to the `gh-pages` branch, which GitHub Pages serves at the link
above. It's live a minute or two later. The steps are in
`.github/workflows/deploy.yml`; to redeploy without a new commit, use **Run
workflow** on the repo's Actions tab.

## Stack

React + Vite, Tailwind, Dexie (IndexedDB), Zustand, Leaflet, Recharts, SheetJS,
vite-plugin-pwa.
