# Project state
Vite, strict TypeScript, plain CSS, Node 24. Run npm ci then npm run dev.
- Engine — src/engine.ts validates and computes 25 frames. Native Node tests cover the model.
- Scenarios — src/scenarios.ts defines five illustrative templates. Clone before editing.
- Editor — src/main.ts owns state, pointer events and SVG wires. Native dialogs edit models. CSS uses explicit component overrides.
- Results — src/results.ts draws canvas charts and rankings. Scrubber reads cached engine frames. Wires light for contributions above 0.001.
## Completed and remaining
- [x] Engine
- [x] Scenarios
- [x] Editor
- [x] Results
- [ ] Save and share
- [ ] Polish
- [ ] Delivery
## Known limitations
Comparison lasts for the current tab session.
