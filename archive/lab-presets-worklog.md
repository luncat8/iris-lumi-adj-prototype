# lab presets worklog

## lab-presets.1 — plan review
- review: the previous plan froze chapter records and invalidated them on edits, contradicting the live-state rule now used by the Courier approach; a separate chapter strip cannot hold qwen's 40 chapters; a matched-sample share is binary for the single-sample chapters of 1-a/1-e/1-c/qwen; the Inspect-in-lab handoff and separate example factory added machinery without a use.
- changed: `plan-lab-presets.md` — design; engine facts table, Play as a lab mode over the same session, chapter state on slider column headers, live scores + seal flags, assisted flag instead of attempt forking, no example factory.
- decision: Play reuses chart and grid; only the play bar is new UI, so every engine (fractional steps, four controls per point, disabled controls) works without descriptor-specific play controls.
- next: catalogue and play model with tests.

## lab-presets.2 — catalogue, play model, play mode
- changed: `playground/presets.js` — feature; 10 curated examples (4× 1-b, 1-a, 1-e, 1-c A/B/C, qwen), exact validation, preset ↔ configuration matching.
- changed: `playground/play-model.js` — feature; chapter focus, seal flags, live log-scaled chapter alignment, arrival reset, edit gating, assisted/finished/success.
- changed: `playground/play-view.js`, `session.js`, `main.js`, `index.html`, `style.css` — feature; play bar, explore/play mode, resume, single creation path `build()` shared by configure and presets.
- changed: `gui-grid.js` / `gui-slider.js` / `gui-toolbar.js` — feature; chapter header buttons with level + percent, external slider freeze, examples row with explicit Load/Play.
- changed: `playground/test/presets.js`, `browser.js`, `load.js`, `package.json` — validation; target hash fixtures, invalid-preset rejection, chapter boundaries and lifecycle on every engine; browser Play on every engine, gating, seals, resume, finish, keyboard headers, mobile width.
- validation: `npm test` pass — contract 414 sessions/188 fits, flight balance 97.0, presets 10 examples, browser lab_play=1 page_errors=0 external_requests=0.
- decision: alignment log-scaled (tol 90%, 10× 60%, 1000× 0%); a ratio curve showed 0% everywhere on 1-b.
- decision: lab tools used during a suspended attempt mark it assisted rather than forking a new attempt — scores are live, so nothing goes stale.
- pitfall: vm-realm arrays fail deepStrictEqual against main-realm arrays (findings).
- next: playtest titles against observed behaviour; consider a `#example=<id>` deep link and a scoped local assist (needs its own adapter contract).
