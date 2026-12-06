# Prescribed story curves · 1-b designer

## Input and ownership

One lab column represents a scene/time point. The existing Adjustments control sets
length. Lab sliders set prescribed optimal values; **Use lab sliders as optimum** captures
a draft, without changing the active target. Prescribed means a known solution, not a
claim of uniqueness or a mathematically minimal action sequence.

A preset contains `points`, `seed`, `task`, `preset.a[]`, `preset.b[]`, and
`preset.mg[] = {open, strength, solve}`. `strength` is the optimal 3rd value; `solve`
is assumed human-like completion quality. `second[]` controls 2nd availability at
each point. Native integer limits remain −9…9 for 1st/2nd, 0…9 for 3rd.

`locks` has one boolean array per field: `a`, `b`, `c` (minigame strength), `second`,
`minigame` (placement), `quality`. True means the generator cannot change that field.
Group controls set all point locks; mixed groups display indeterminate. Locks constrain
generation, not manual author edits. 1st values and minigame placement start locked.
Length, task and seed stay fixed during tuning; change lab configuration and recapture
to author a different length. Recapture intentionally starts a new draft and default locks.

## Generation and evidence

`designer.js` calls canonical native simulation rather than copying its math. Curve
mode adds the prescribed effect to a seeded background. Line mode subtracts that effect
from the background so the target itself stays straight. Completion quality never moves
the optimal target. Full legal minigame controls remain available in the lab; the assumed
human model caps its filter choice at rounded optimal strength × completion quality.

A legal prescribed witness certifies reachability. An unavailable prescribed action is
a conflict, not something to silently mask. A failed heuristic fit means unknown, not
impossible. Completed bounded exhaustive subset searches can certify 1st-only and
1st+2nd exclusion at the native balance gap; capped searches stay unknown. No uniqueness,
other-pair exclusion or empirical player difficulty is claimed.

Difficulty is explicitly an uncalibrated proxy: human-like solver maximum residual / 1.5,
clamped to 0…1. Segment success and subset errors appear separately. The optional balance
criterion asks that both restricted subsets be excluded; final success requires completed
subset proofs, not merely poor heuristic fits. Real-player telemetry is needed to calibrate
the proxy and expected completion before using them as shipping difficulty predictions.

`designer-model.js` clones captured input and performs deterministic coordinate search,
scoring distance outside the requested difficulty band plus heuristic balance deficits.
Paired wave/filter proposals avoid a flat initial score when both free optima start at zero.
Only unlocked fields produce candidates, only legal candidates are evaluated, and no
worse-scoring candidate is retained. It evaluates at most 320 candidates, yielding between
evaluations. Exhausted budget or local minimum returns the best legal proposal with an
explicit unmet/uncertified status, never a proof of infeasibility. A locked contradictory
preset is reported and cannot be installed. Candidate search does not relax locks.

## Integration

The authoring panel reviews analysis, non-mutating recommendations, per-field changes,
and search status before explicit application. Applying rebuilds a zero-control lab
session with the prescribed witness, shared chart/grid and native evaluation. Show
solution → Apply solution verifies that witness. Custom Play and Restart retain the
authored preset. Authored sessions never match seed-based catalogue examples. Changing
normal lab configuration starts a normal generated session; the captured draft remains
separate until recapture. The feature supports 1-b only and disables itself for other
engines or during play/search. Classic scripts and file:// operation require no build.

## Manual pass list

- Set 1st sliders, capture, and inspect their prescribed values and default locks.
- Toggle a whole lock group, then one scene; check mixed group indication.
- Set fixed minigame locations and expected completion; analyze conflicting availability.
- Generate, review changed fields, and apply; verify locked story/placement never drift.
- Verify Show solution → Apply solution matches; Play/Restart keep the authored target.
- Lock every field and request an unreachable band: inspect explicit unmet status.
- Open on file:// and HTTP; inspect narrow-screen horizontal table scrolling.
