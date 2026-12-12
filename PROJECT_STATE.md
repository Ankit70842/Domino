# Project state
Vite, strict TypeScript, plain CSS, Node 24. Run npm ci then npm run dev.
- Engine — src/engine.ts validates and computes 25 frames. Native Node tests cover the model.
- Scenarios — src/scenarios.ts defines five illustrative templates. Clone before editing.
- Editor — src/main.ts owns state, pointer events and SVG wires. Native dialogs edit models. CSS uses explicit component overrides.
## Completed and remaining
- [x] Engine
- [x] Scenarios
- [x] Editor
- [ ] Results
- [ ] Save and share
- [ ] Polish
- [ ] Delivery
## Known limitations
Dense graphs may overlap. No storage yet.
