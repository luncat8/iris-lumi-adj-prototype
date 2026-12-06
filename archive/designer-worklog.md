# Designer tooling

- plan: `archive/designer-plan.md`
- changed: `playground/designer.js` — feature: native preset generation, validated input, legal-witness/heuristic/subset-proof analysis.
- changed: `playground/designer-model.js` — feature: slider capture, group/point locks, bounded non-worsening tuning.
- changed: `playground/designer-session.js`, `engines/e1b.js` — feature: authored contract sessions and constrained fitting.
- changed: `playground/designer-view.js`, `style.css`, `index.html`, `main.js` — feature: lab authoring panel, proposal review, classic-script wiring.
- changed: `session.js`, `presets.js` — feature/fix: authored Play retention, draft isolation, search gating, no false catalogue match.
- changed: `playground/test/designer*.js`, `test/browser.js`, `package.json` — regressions: locks, completion invariance, legal witnesses, bounded failure, file/HTTP authoring.
- validation: `npm test` passed (435 contract sessions, 202 fits, file/HTTP designer smoke, zero browser errors/external requests); `git diff --check` clean.
- measurement: 12-scene locked story and 3 fixed minigames reach difficulty proxy 0.548 (target 0.55±0.15) in 3 evaluations; both subsets certified excluded.
- decisions: UI uses existing lab sliders; story and minigame placement default locked; expected completion changes the human model, never the target.
- review: replaced unsafe automatic placement edits and tautological solvability with legal witness checks; lazy named factory resolves native lexical globals.
- pitfalls: failed heuristic fits are unknown; search budget/local minima do not prove locked input infeasible; difficulty proxy is uncalibrated.
- next: calibrate solver proxy and minigame completion assumptions against recorded designer/playtest runs.
