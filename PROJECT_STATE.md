# Project state
Vite, strict TypeScript, plain CSS, Node 24. Run npm ci then npm run dev.
- Engine — src/engine.ts validates and computes 25 frames. Native Node tests cover the model.
- Scenarios — src/scenarios.ts defines five illustrative templates. Clone before editing.
- Editor — src/main.ts owns state, pointer events and SVG wires. Native dialogs edit models. CSS uses explicit component overrides.
- Results — src/results.ts draws canvas charts and rankings. Scrubber reads cached engine frames. Wires light for contributions above 0.001.
- Save and share — src/storage.ts validates JSON and share payloads. Autosave on changes and drag completion.
- Polish — scripts/offline.mjs versions the production shell. Empty drafts restore locally. e2e/ui.mjs passed under /Domino/ at 380 and 1360 px including offline reload. 100-node starts through two animation frames took 153 and 218 ms respectively in headless Chromium.
- Delivery — .github/workflows/pages.yml checks and deploys dist. README.md documents setup and REVIEW.md covers manual phone tests. All seven milestones implemented.
## Completed and remaining
- [x] Engine
- [x] Scenarios
- [x] Editor
- [x] Results
- [x] Save and share
- [x] Polish
- [x] Delivery
## Known limitations
Physical phone installation and the hosted Actions deployment are unverified. Dense layouts may overlap. Large snapshots are best shared as JSON.
