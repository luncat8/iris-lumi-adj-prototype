# Courier approach — implementation evidence

plan: `plan-flight.md`
changed: `flight/` — standalone flight scenario, cockpit controls, telemetry and reversible checkpoint progression.
changed: `index.html`, `playground/gold.css`, `AGENTS.md` — mission navigation and ownership map; gold rules remain unchanged.
changed: `playground/test/flight.js`, `browser.js`, `package.json` — mission model, balance and browser regressions.
review: gold's actual-settings lookahead and invalidated downstream catches provide the correct semantics for a one-step redo; keep the new mission independent.
validation: `npm test` (contract, gold, flight and browser); feedback-only coordinate player averaged 87.2/100 across 10 seeds, not a guarantee for each route.
decisions: position pulse, drift trim and incoming-wave damper map directly to the shared 1-b model; flight is explicitly an abstract simulator, not orbital physics.
visual: desktop 1440 px cockpit inspected; responsive overflow covered by browser test.
next: playtest whether pilots understand the drift/damping distinction and use the forecast to decide when to revisit a sector.

## flight.2 — per-point availability and minigame assist
- changed: `flight/model.js` — feature; seeded per-point availability (pulse 90% everywhere, trim 70% from point 2, damper 60% from point 4, minigame 30%), corridor regenerated from the online tools only, `assist(pct)` tiers: 100% pair / 90% current at full precision, ≤80% trim+damper with stepped precision and an arrival floor.
- changed: `flight/view.js`, `flight/index.html`, `flight/flight.css` — feature; offline note, "Locked" sliders, minigame slider block (release runs the assist), availability-aware diagnosis, updated advice and help.
- changed: `playground/test/flight.js`, `playground/test/browser.js` — validation; availability windows, seed reproducibility, locked edits, assist scope/monotonicity/floors/completion stand-down; browser assist run and sector-4 damper unlock.
- validation: `npm test` pass; feedback-only player average 87.2 → 97.0 (the corridor is now built from online tools only, so locked points stay solvable).
- decision: the assist searches from current settings and only applies steps that score at least max(current, arrival); the 100% tier solves the current sector solo first — a summed pair objective let the previous sector drop to 82.8 while "fixing" both.
- decision: unavailable tools flip `enabled=false`, so the shared 1-b evaluate forces them to zero and the witness masks their solutions — the same pattern the sector-1 damper already used.
- pitfall: `.tool { display:block }` overrides the `hidden` attribute; `.tool[hidden]` is required (full note in findings).
- next: playtest whether players read the offline note and use the minigame tiers; consider tuning the availability odds per route.

## flight.3 — minigame helper flies every tool
- changed: `flight/model.js` — feature; full-precision assist tiers (100/90) search every tool including offline ones (`improve(from, mask, helper)`); flight sessions keep all controls engine-enabled and the pilot is gated by the availability matrix (`set`, degraded tiers), so helper-set offline values survive evaluation; corridor generation zeroes offline values explicitly.
- changed: `flight/view.js` — feature; offline sliders read "Locked" until the helper sets them, then show the helper's value.
- changed: `flight/index.html` — feature; minigame and help copy state the autopilot rule.
- changed: `playground/test/flight.js` — validation; messy-point-8 route proves full tiers move the offline pulse and damper and improve the sector, degraded tiers leave offline sliders at 0, pilot edits still rejected, helper values survive later edits.
- changed: `plan-flight.md`, `findings-pitfalls-skills.md` — docs; helper-access rule and the engine-zeroing pitfall.
- validation: `npm test` (contract, gold, flight, browser) pass; balance player 97.0 unchanged — the pilot path is untouched.
- decision: full tiers are the autopilot (availability limits the pilot, not the helper); degraded tiers stay inside online trim+damping. Offline moves are rare by design — the corridor is built from online tools, so they pay off only on inherited messes (counter-slope via offline trim, wave damping via offline damper).
- pitfall: `playground1bEvaluate` zeroes disabled controls on every evaluate, so searching over them silently no-ops (full note in findings).
- next: playtest whether the minigame reads as "the autopilot fixes what you cannot"; consider a balance pass for routes where minigame-only points strand large messes.

## flight.4 — chapter navigation on the points line
- changed: `flight/model.js` — feature; `goto(target)` replaces the lock/advance/back button flow: a forward jump seals every sector it crosses, a backward jump reopens the target and clears its record and everything after it, opening the current point seals it (the final chapter has no next point), and landing on the last point with every sector sealed completes the mission. `back()` becomes `goto(sector - 1)`; `frontier` and `canBack` removed.
- changed: `flight/view.js`, `flight/index.html`, `flight/flight.css` — feature; route points are chapter buttons (`li > button.dot`), sealed points colored by level (mint ≥ 85, amber ≥ 60, red below), current point with a double-border ring, `SOLVED n/8 · p%` in the mission meta, lock button replaced by a seal-status note, navigation row removed, cockpit compacted.
- changed: `playground/test/flight.js`, `browser.js` — validation; chapter-navigation model tests (crossed-sector sealing equals one-by-one recording, reopen semantics, current sealing, final completion, assist-reopened sector stays open across a forward jump) and browser assertions for dot counts, level colors, solved share and seal-to-complete.
- validation: `npm test` (contract, gold, flight, browser) pass; balance player 97.0 unchanged — navigation and GUI only, the math is untouched.
- decision: sealing happens on the move, not on a button: the chapter metaphor makes the record implicit, and the current-point seal is the only way to record the final sector, which has no next point to proceed to.
- decision: the numeric solved share sits in the mission meta line (`SOLVED 5/8 · 63%`) — always visible, beside the locked average, without adding a element to the route line.
- pitfall: `render()` rebuilds each dot's `className`, so the base `dot` class must be re-added on every paint; a selector like `.route .dot` silently matches nothing once it is overwritten (found by the browser smoke).
- next: playtest whether players discover the current-point seal for the final chapter; consider level-color thresholds tuned to the mission target if the mint band reads as too generous.

## flight.5 — preserve records on chapter visits
- review: flight.4 coupled backward navigation to score invalidation; visiting is now separate from editing, and the navigation comment is within the two-comment budget.
- changed: `flight/model.js` — fix; backward visits preserve all records and settings while reopening editing after completion.
- changed: `flight/index.html`, `plan-flight.md` — docs; navigation preserves records, actual edits still invalidate from the changed sector onward.
- changed: `playground/test/flight.js`, `playground/test/browser.js` — regression coverage for backward visits, completed-route records/colors/progress and subsequent edit invalidation.
- changed: `plan-lab-presets.md` — design; named engine/configuration presets with Explore and generic sequential Play, descriptor-driven controls and preserved chapter records.
- validation: touched JS passes `node --check`; focused flight tests and `npm test` pass; 414 contract sessions, 188 fits, flight balance 97.0, browser page_errors=0 external_requests=0.
- decision: only navigation semantics change; causal score invalidation remains necessary when player or assist settings actually change.
- next: implement the preset catalogue and shared example factory with deterministic capability/witness tests before adding Play UI.

## flight.6 — live point states and percentages
- review: flight.5 kept records on visits, but every edit/assist still cleared downstream records, so route colors vanished while tuning; the record model was the cause, not the view.
- changed: `flight/model.js` — fix; `records` split into `sealed` flags and live `scores` refreshed after every edit, undo, reset and assist; `invalidate` removed; `total()` sums live scores of sealed sectors.
- changed: `flight/view.js`, `flight/index.html`, `flight/flight.css` — feature; every point colored by live level with a percentage under the circle, sealed = filled, unsealed = ring; meta shows SEALED, SEALED AVG and SOLVED ≥85; help/instruction copy updated.
- changed: `playground/test/flight.js`, `browser.js` — validation; live scores, edits/assists never unseal, re-completion after an edit; browser checks 8 levels + percents at boot and an edit repainting without unsealing.
- changed: `plan-flight.md`, `findings-pitfalls-skills.md` — docs; live-state route rule replaces the invalidation rule.
- validation: `node playground/test/flight.js` pass, balance 97.0 unchanged; `node playground/test/browser.js` page_errors=0 external_requests=0.
- decision: with live scores, records lose their reason to exist; an edited route completes by re-sealing only the final point, and its score equals what re-walking would record.
- decision: SOLVED counts points currently ≥85 (solution progress), SEALED counts flown points — the old SOLVED was a sealed count under a misleading name.
- next: playtest whether red rings on unflown points at start read as a to-do list rather than failure.

## flight.7 — correction gate: hard routes rerolled, correctability asserted
- review: the generator could deal routes whose loss was practically unfixable (trim recovery ceilings 29.2–48.2) and one-step wins existed only for undamaged arrivals, so playing on did not reliably give a more-or-less correct result.
- changed: `flight/model.js` — feature; route gate re-rolls up to 8 candidates keeping the best: correlated availability, content floors (4 trims, 3 dampers, 1 minigame past the first) and a slip sweep — pulse/damper d1–3 and trim d1 recover to 55, doubled trim gains 15 over arrival, witnessed upstream, 2-pass polish.
- changed: `playground/test/flight.js` — validation; route-structural rewrite plus a 552-case correctability sweep (recovery floors; no one-move win of a 5-tolerance-damaged sector), fumbled-route survival ≥68 with revise pass ≥85, balance player unchanged.
- changed: `playground/test/contract.js` — validation; per engine: a fit reaches the same answer from clean and lossy starts, and one control move cannot clear a corruption spread over two tools.
- changed: `playground/test/browser.js` — regression; courier smoke finds the minigame and damper points structurally instead of pinning sector numbers.
- changed: `plan-flight.md` — docs; gate, difficulty floor and test coverage.
- changed: `experiments/flight-*.js` + logs — evidence; per-tool recovery tables, two-pass margins, one-step census (8/3057 wins, all zero-past-damage), gate convergence mean attempts 1.40 max 3, 0 misses/30 routes.
- validation: `npm test` pass — 435 contract sessions/202 fits, flight 552 sweeps, balance 95.8, fumbled 71.0/revise 90.8, browser page_errors=0; create ~32 ms/route; 60-seed means games 2.40, trims 5.83, dampers 4.77.
- next: trim d2 stays help-only (ceiling 29.2); deeper trim correction needs a new tool or tier, not looser tests.
