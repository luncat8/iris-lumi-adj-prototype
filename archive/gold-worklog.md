# Gold run — implementation evidence

plan: `plan-gold.md`
changed: `playground/gold-model.js` — feature: native-adapter gold recovery, wash records, one-station redo and completion.
changed: `playground/gold-view.js`, `gold.css`, `index.html` — feature: default gold gameplay, sluice illustration, contextual tools, two-station feedback, mobile sticky assay, independent lab mode.
changed: `playground/gui-toolbar.js` — feature: adjustment-count range input with immediate application and engine-specific stops.
changed: `playground/main.js`, `AGENTS.md` — composition and ownership map.
changed: `playground/test/gold.js`, `test/browser.js`, `package.json` — pure game coverage and file/HTTP gameplay/browser regressions.
review: retained native math and existing adapter evidence; no duplicate simulation or global-name collisions introduced.
validation: `npm test` passed (414 sessions, 188 fits; gold model and full browser suite); final mobile assay batch passed browser suite again; touched JS syntax and `git diff --check` passed.
visual: inspected desktop 1440 px and mobile 390 px screenshots; no horizontal overflow; added sticky mobile catch readout so feedback remains visible while tuning.
decisions: RMS-derived recovery is explicitly a strategy abstraction, not fluid physics; one-step return invalidates downstream records, preventing duplicated or stale gold.
next: playtest whether 68 g is attainable and satisfying without curve access; tune recovery sensitivity and tool feedback from observed decisions rather than solver performance.


## Balance and compact layout
plan: `plan-gold.md`
changed: `playground/gold-river.js` — feature: seeded 1-b scenario with nonzero flow from station one and strong incoming-wave damping from station two.
changed: `playground/gold-model.js` — balance: recovery RMS scale 1.8 → 0.5; native simulation unchanged.
changed: `index.html`, `gold.css`, `gold-view.js` — compact header, smaller sluice, short inline tool feedback and tighter controls; mobile sticky assay retained.
changed: `main.js`, `test/load.js`, `AGENTS.md` — scenario composition, test exposure and ownership map.
changed: `test/gold.js`, `test/browser.js`, `experiments/gold-balance.js` — local-player balance regression, desktop density assertion and engine comparison; decision evidence in `experiments/gold-balance.log`.
review: previous tests proved exact reachability but did not protect tool usefulness; forgiving RMS scoring and late wave/filter targets made two tools dispensable.
validation: full `npm test` passed (414 adapter sessions, 188 fits; gameplay, 10-seed balance and browser suite); JS syntax and diff whitespace passed. Final station-one diagnosis copy checked separately.
evidence: feedback-only coordinate player over 10 seeds averages gate=27.8%, gate+flow=53.9%, all=91.1%; default all-tools=94.1%. These are heuristic measurements, not subset impossibility proofs.
decisions: keep 1-b for six-sample station feedback; alternate 4–7 flow targets to bound slope and use 5–9 baffle targets to make incoming waves matter.
visual: inspected 1440×900 and 390×900 screenshots; desktop controls/navigation fit by ~610 px, mobile page ~1030 px; no overflow.
next: playtest whether water-flow direction and baffle tuning are understandable without viewing curves; refine hints rather than softening recovery until one-tool play succeeds.

## Trial feedback
plan: `plan-gold.md`
changed: `gold-model.js` — arrival baselines and single-input undo, with record invalidation and station boundaries.
changed: `index.html`, `gold-view.js`, `gold.css` — ideal/current profiles, arrival deltas, clearer tool effects and trial actions.
changed: `test/gold.js`, `test/browser.js` — undo, baseline, profile and live forecast coverage.
review: existing next forecast shows untuned downstream settings, not an optimum; label and profile make that distinction explicit.
validation: `npm test` passed (414 sessions, 188 fits; gold balance and file/HTTP browser coverage).
decisions: retain the strategy abstraction and existing local redo; the visible ideal is the model target, not a physical fluid measurement.
next: playtest whether the profiles and arrival comparisons lead players to make useful upstream/downstream tradeoffs.
