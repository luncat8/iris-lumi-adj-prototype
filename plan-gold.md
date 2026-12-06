# Gold run

## Experience
The default view is an eight-station gold-sluice run using the native 1-b math with a gold-specific target generator. The compact layout keeps assays, three sliders and navigation within a desktop viewport; large introductory headings are omitted. The curve laboratory remains independently available. Gold recovery is a game interpretation of curve error, not a fluid simulation.

Flow targets are nonzero (magnitude 4–7) from the first station, with sign chosen to keep accumulated slope bounded. Baffle targets are 5–9 from station two onward. Gate targets range from −6 to +6. All targets are obtained by evaluating the shared native model with these seeded controls; no simulation is duplicated.

At each station, three stepped range inputs change the feed-gate offset (immediate response and residual carry), water-flow trim (accumulating trend and growing turbulence), and settling baffles (damp incoming turbulence only). Each control describes direction and limitations. Feedback includes a visible sluice, current and next-station profiles against the ideal, recoverable gold, loss diagnosis, and the next station with its current settings. Both estimates show the change from arrival. The profile is an abstract model of water balance, not a physical measurement; target controls stay hidden.

## Decisions and consequences
Live trials cost nothing. Washing records the station's recovery, replacing rather than accumulating a previous wash. Any edit invalidates washed results at that station and downstream. Advancing requires washing; a poor wash does not block progress. One station behind the furthest reached station remains editable, allowing a local redo without arbitrary travel through history. Undo reverses the last slider input; reset restores settings on entering a station. Both invalidate a recorded catch. Arrival baselines reset on entering or revisiting a station. A new run replaces all settings and records. Restart repeats the same seed.

Every station contains 10 g. Recovery is 1 / (1 + (RMS error / 0.5)^2), averaged over all six samples, and converted to grams. The displayed next-station estimate uses actual current downstream settings, not the stored solution. Finishing scores the recorded total against an 85% recovery goal. Completion requires every record to be valid.

## Architecture
- `playground/gold-river.js`: seeded scenario adapter over the existing 1-b model; target and fitting goal remain consistent.
- `playground/gold-model.js`: pure run state and actions, adapter injected for testing.
- `playground/gold-view.js`: game DOM, visual sluice, feedback and event bindings.
- `playground/gold.css`: isolated game styling and responsive layout.
- `playground/main.js`: composition and mode wiring only.
- Root HTML: game shell and optional independent curve lab.
- Lab adjustment-count slider indexes the engine's supported point counts; input applies immediately.

## Validation
Balance regression tests compare gate-only, gate + flow, and all-tool coordinate-search players over ten fixed seeds. Search reads current catch feedback only, never the witness. Aggregate recovery must stay below 40% / 65% for the first two masks and above 85% for all three. These are heuristic measurements, not impossibility proofs. `experiments/gold-balance.js` compares alternative engines and scoring scales.

Node contract tests cover deterministic runs, witness recovery, causality, actual lookahead, record replacement/invalidation, one-step rewind, reset, restart, and completion. Browser coverage exercises game controls, washing, advancing, rewind, completion, mode switching, file/HTTP boot and mobile overflow alongside the existing lab suite.

Manual pass: judge whether the three tool descriptions predict their effects; watch gold/loss change while dragging; compare profiles, current recovery and downstream forecast against their arrival baselines; undo an input and reset to arrival; wash, advance, revise a prior station and rewash; finish a run; check small-screen control readability and keyboard focus.
