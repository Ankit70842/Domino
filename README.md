# Domino

Build a cause-and-effect graph, apply one shock and follow the next 24 ticks. Domino runs entirely in your browser. The five examples are illustrative models, not scientifically validated predictions.

## Try it

1. Start with Fuel price shock. The yellow ring identifies the shock target. Adjust the signed percentage and tap **Run simulation**.
2. Moving pulses show outgoing effects. Bright paths show incoming effects. Green links preserve the sign of a change and red links reverse it. Pause and drag the timeline to inspect a tick.
3. Open **Results** to rank nodes by their largest absolute change. Tap a row to isolate its curve. Change the shock and run again to compare both snapshots on the same scale. The comparison lasts until you reload.
4. Tap the scenario title for other examples or a blank canvas. Use the info button to edit the title and description. Add nodes with **+**, drag to position them or use arrow keys on a focused node. Select **Link**, then the cause and the affected node. Tap a node or numbered link to edit or delete it. Drag the background to pan when zoomed.

[MODEL.md](MODEL.md) describes the deterministic recurrence. Strength ranges from −1 to 1. Delay adds 0–8 extra ticks before a change arrives. Even zero delay requires one tick. Values are normalized deviations, with zero as baseline.

## Save, share and install

Domino autosaves one draft on the current origin. Switching models, importing or opening a valid shared link replaces that draft. Export important models as JSON using the share button. Share links include all scenario data in a URL fragment, which the app clears after reading. Anyone with the link can read it. Use JSON for long links.

Open the production site once online over HTTPS or localhost. Wait for the offline cache to install before disconnecting. Use the browser installation option or Add to Home Screen. Updates activate after older tabs close. Clearing site data removes both offline files and the draft. Development mode skips the worker.

## Develop and verify

Use Node.js 24 and npm. There are no runtime packages, external services or API keys.

```sh
npm ci
npm run dev
```

Before each milestone commit run all four checks.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The production build includes a content-versioned service worker. Start the preview with `npm run preview`. It binds to 0.0.0.0 on strict port 5173. In another shell run the browser suite.

```sh
npx playwright install chromium
npm run e2e
```

Alternatively set CHROMIUM to a local Chromium executable. Pass an optional URL with `npm run e2e -- http://localhost:5173/`. The suite exercises touch at 380px and mouse at 1360px, checks offline reloads and prints the time from starting a 100-node simulation through two animation frames. This is a smoke test, not a device benchmark.

## Deploy

In repository Settings → Pages choose GitHub Actions as the source. The workflow verifies pushes and pull requests, serves the build under /Domino/ for browser tests and deploys the verified dist directory only from the default branch on push or manual dispatch. It uses GitHub's built-in token. Vite assets, manifest URLs and service worker registration resolve relative to the deployed directory.

## Project map

- [PLAN.md](PLAN.md), [DECISIONS.md](DECISIONS.md) and [PROJECT_STATE.md](PROJECT_STATE.md) record scope, choices and handoff state.
- The pure engine and scenario templates live in src/engine.ts and src/scenarios.ts. The editor and playback controller live in src/main.ts. Canvas charts and validation of imported snapshots live in src/results.ts and src/storage.ts.
- [REVIEW.md](REVIEW.md) covers phone checks. Dense models may need manual repositioning. The editor allows up to 150 nodes and 600 directed links.
