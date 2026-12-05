- keep this map updated when ownership changes:
	main.js — composer: $, game object, boot, wiring. implements nothing.
	rng.js — seeded PRNG. edit for seeding.
	sim.js — engine state machine, adj/run buffers. edit for formulas, constants.
	level.js — level creation, target, control buffers, apply, summary. edit for windows, target policy.
	solver.js — greedy coarse-to-fine optimizer with next-1st rollout, auto-solve, human-like playthrough. edit for search, scoring.
	skin-debug.js — canonical sliders skin. edit for debug controls.
	cards.js — seeded sign-group decks, candidate lookup and shared journey mappings.
	skin-gold.js, skin-photo.js — journey controls, visuals, forward cues and finales.
	plot.js — debug canvas, loss colours. edit for curve drawing.
	sliders.js — control grid under plot. edit for widgets.
	toolbar.js — toolbar buttons, status line. edit for debug helpers.
	hint.js — hint records, hint mode select, hint line. edit for hint modes.
	turn.js — debug/turn mode, cursor, phases, back-1 rule, finale. edit for progression.
	overlay.js — modal panel for finale and minigames. edit for overlay layout.
	minigame.js — minigame host, residual curve. edit for contract.
	mg-stop.js — default timing minigame. edit for its feel.
	experiments/load.js — runs page scripts in one node vm context.
	experiments/solvability.js, experiments/recovery.js, experiments/human.js — machine-log experiments, logs in experiments/logs/.
	test/sim_smoke.js, test/dom_smoke.js, test/candidates_smoke.js — L1 smokes.
	test/journey_browser.js — real-browser journey controls, cues and finales.
- new code goes to its owner, never appended "because the file is already there". no owner exists -> new file + header + map entry.
- Keep files under ~600 lines where practical. Go beyond that only with a reason
- moves are pure moves: contiguous ranges, snap to enclosing declarations, no behavior change.
- refactor or dedup mixed into a move = defect. separate plan, record the idea as a finding.
