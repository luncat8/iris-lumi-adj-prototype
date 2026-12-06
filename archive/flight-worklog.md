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
