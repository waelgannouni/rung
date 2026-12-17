# Rung

A weekly strength plan and workout log for the phone. It installs to the Home Screen, works fully offline and keeps all data on the device. No account, no server, no tracking.

**Open it:** https://waelgannouni.github.io/rung/

## What it does

- Shows today's session, warm-up and the right number of sets for the program week
- Logs sets with big controls, a rest timer that survives a locked phone, and undo
- Suggests when to add or drop weight, and says why. It never changes a weight by itself
- Tracks pull-up and dip ladders, records, body weight and sessions per week
- Checks for shin pain before sport, and has a step-by-step return to running
- Exports and imports a backup file, with automatic snapshots on the device

## Run it

```sh
npm ci
npm run dev        # development
npm test           # unit tests
npm run build      # production build in dist/
npx playwright install chromium webkit
npm run e2e        # browser tests against the production build
```

## Change an exercise

Everything about the plan is in [`src/data/plan.ts`](src/data/plan.ts): exercises, sets, tips, swaps, warm-ups and skill ladders. Keep the `id` of an exercise when you only rename it, because its history is stored under that id. Give a new exercise a new `id`.

Push to `main` and GitHub Actions tests, builds and publishes the site. Open phones then show "Update ready".

## How it is organised

| Folder | Holds |
| --- | --- |
| `src/data` | The plan and the guide texts |
| `src/logic` | Program weeks, weight suggestions, skill tests, timers. Plain functions, no UI |
| `src/store` | IndexedDB, migrations, backups and workout actions |
| `src/screens`, `src/ui` | React screens and shared parts |
| `src/sw.js` | Service worker for offline use and updates |

## Change the stored data

Raise `SCHEMA_VERSION` in `src/store/schema.ts` and add one step to `MIGRATIONS`. The same step upgrades the database on the phone and older backup files. A snapshot is kept before each upgrade.
