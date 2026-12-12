# Project state
Vite, strict TypeScript, plain CSS, Node 24. Run npm ci then npm run dev.
- Engine — src/engine.ts validates and computes 25 frames. Native Node tests cover the model.
- Scenarios — src/scenarios.ts defines five illustrative templates. Clone before editing.
- Editor — src/main.ts owns state, pointer events and SVG wires. Native dialogs edit models. CSS uses explicit component overrides.
- Results — src/results.ts draws canvas charts and rankings. Scrubber reads cached engine frames. Wires light for contributions above 0.001.
- Save and share — src/storage.ts validates JSON and share payloads. Autosave on changes and drag completion.
## Completed and remaining
- [x] Engine
- [x] Scenarios
- [x] Editor
- [x] Results
- [x] Save and share
- [ ] Polish
- [ ] Delivery
## Known limitations
Blank canvases reset to the example on reload. Long links can exceed messaging limits, use JSON.
