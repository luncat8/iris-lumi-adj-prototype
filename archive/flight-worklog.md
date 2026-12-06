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
