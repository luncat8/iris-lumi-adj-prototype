# Curve laboratory examples — presets and chapter play

## Goal and boundaries

The Curve laboratory offers named, reproducible examples that can be explored with the full-curve tools or played one adjustment point at a time. A **preset** selects an engine, seed and exact configuration. **Play** is a mode of the laboratory over the same session: the same chart and slider columns, with focus on one chapter (adjustment point) at a time and a live state on every chapter. Neither replaces an engine's simulation or target generator.

Every registered engine is accessible. Gold run and Courier approach keep their own targets, scores and tool rules; lab examples are not passed into `flightMission` (eight points, three integer controls, 1-b only). Classic scripts and local data only: `file://` and HTTP, no build, backend or external assets. Presets describe generated examples, not saved player sessions. Persistence, import/export, share links and a local assist are outside this release.

## Engine facts the design rests on

| engine | N | chapters | samples per chapter | controls per point | tolerance |
|---|---|---|---|---|---|
| 1-b | 48–144 | 8/12/16/24 | 6 | 3, integer | 0.05 |
| 1-a | 12 | 12 | 1 | 3, steps 0.5/0.1 | 0.15 |
| 1-e | 24 | 24 | 1 | 4 (two 3rd-type), mixed steps, many disabled | 0.05 |
| 1-c A/B/C | 16 | 16 | 1 | 3, mixed steps, some disabled | 0.05 |
| qwen | 40 | 40 | 1 | 3, mixed steps, some disabled | 0.25 |

Consequences: a chapter strip must hold 40 chapters on a phone, so chapter state lives on the slider columns, which are already aligned with the chart and scroll with it. Most chapters are a single sample, so a matched-sample share per chapter is binary and useless as a progress number; a tolerance-relative alignment is used instead. Every engine's first point is sample 0, so no chapter-less prefix exists; scoring still starts at `points[0]` so a future engine with a prefix stays correct.

## Entry and player flow

- An **Examples** row in the lab toolbar: a selector (`Custom — current settings` plus the curated presets), a one-line preview (engine, seed, points, task, stage, sparsity and what to watch for) and **Load** / **Play** buttons. Browsing the selector only updates the preview; it never touches the session.
- **Load** creates the preset's session in Explore. **Play** creates it fresh (zero controls) and enters Play. With `Custom` selected, Load is disabled and Play starts a fresh attempt on the current configuration — it must reproduce the current target, never a nearby preset. A preset whose configuration is later edited in the toolbar shows as `Custom`.
- **Play mode** keeps chart, stats and slider columns. Only the current chapter's sliders are editable; other columns are visibly frozen. Each column header is the chapter button: a click focuses that chapter. The play bar shows chapter `k / K` and its x, current and next chapter alignment, sealed and matched counts, **Reset chapter** (to the settings on arrival), **Seal & next** (on the last chapter: **Finish**), and **Back to lab**.
- Fit, show/apply witness, New level and configuration inputs are Explore-only and hidden in Play. A whole-curve fit cannot honour a one-point-at-a-time promise.
- **Back to lab** keeps the attempt with the session. While an attempt exists, Explore shows **Resume play**. Any mutation in Explore during a suspended attempt (slider, reset, fit, apply witness) marks the attempt **assisted**; the summary says so. Creating a new session (configure, New level, Load, Play) discards the old attempt. Navigation between Gold run and the lab keeps it.

## Chapter state

- Chapter k watches samples `[points[k], points[k+1])`; the last ends at `N`.
- Chapter alignment is log-scaled on r = max|Δ| / tolerance: `100 − 10·r` below the tolerance, `90·(1 − log10(r)/3)` above it, floored at 0. The engine's strict tolerance maps to 90%, 10× to 60%, 1000× to 0%. A log scale is required because unadjusted 1-b errors reach hundreds of tolerances; a ratio curve reads 0% until the final step and shows no progress. **Matched** uses the engine's strict rule `max|Δ| < tolerance` (alignment above 90). Levels: matched = mint, ≥ 60% = amber, else red — the same bands players learn in the Courier approach.
- **Every chapter always shows its live state**: level color and rounded alignment percentage on every column header, recomputed after every evaluation. Edits upstream repaint downstream chapters; nothing is ever cleared.
- **Sealing** is a flag, never a frozen score. Seal & next seals the current chapter and moves on; clicking a later chapter seals every chapter crossed; clicking the current chapter seals it; clicking an earlier chapter only moves focus. Sealed headers are filled, unsealed ones ringed. Edits and resets never unseal.
- The arrival baseline is the current chapter's control values when focus arrives; Reset chapter restores them. No-op edits change nothing.
- **Finished** when every chapter is sealed and the last one is sealed from the last chapter. **Success** when, at that moment, every chapter is matched (whole curve within tolerance). The summary shows matched K/K, whole-curve max|Δ| and the assisted flag. Focusing an earlier chapter after finishing reopens editing.
- Controls come from descriptors: every control with `x === points[k]`, any count and type, native step/range, `enabled` respected. Disabled controls stay disabled and zero; a chapter without enabled controls can still be sealed.
- No availability lottery and no minigame: native availability and the sparse mask are authoritative.

## Preset data and reproducibility

`playground/presets.js` owns the declarative catalogue and its exact validation. Entry: `{id, title, summary, engine, seed, points, stage, task, subpoints}` — no functions, targets or witnesses. Validation is exact: unknown engine, unsupported point count, task, stage on a fixed-stage engine (must be 3) or sparse mode is an error, never the toolbar's nearest-supported fallback. Titles describe observed behaviour, not difficulty.

Curated first set: 1-b (default wave + filter, impulse-only warm-up at stage 1, straight-line task, sparse 3rd at 16 points), one each for 1-a, 1-e, 1-c A/B/C and qwen.

Tests pin a short hash of each preset's target. A generator change that redefines an example fails the test; the fixture and the preset text are reviewed together. No claim of reproduction across future generator revisions.

## Ownership

- `presets.js` — catalogue, exact validation, preset ↔ configuration matching.
- `play-model.js` — chapter index, seals, live chapter scores, arrival values, assisted/finished flags. Pure functions over a session; no DOM; reuses preallocated buffers sized at start.
- `play-view.js` — play bar and summary DOM, its own events.
- `session.js` — single creation path (`configure`), mode, edit gating through the play model, busy guard. Mode changes and loads are rejected while a fit runs.
- `gui-grid.js` — column headers become buttons and paint chapter state when given one; `gui-slider.js` accepts an external freeze.
- `gui-toolbar.js` — examples row, mode-dependent visibility.
- `index.html` owns script order; `main.js` stays composition only.

No separate example factory: the session already owns the only creation path and Play reuses the same session, so a factory would only forward to `engine.create`.

## Implementation slices

1. Catalogue + validation + tests (all presets create deterministically, zero controls, witness replays within each adapter's bound, target hashes pinned, invalid entries rejected).
2. Examples row and exact Load in Explore.
3. Play model with tests on every engine: chapter boundaries, alignment/matched rule, live repaint, seal lifecycle (forward/backward/current/final), reset to arrival, edit gating, assisted flag, finish/success, revisit after finish.
4. Play mode in the lab: grid chapter headers and freezing, play bar, mode switching, busy rejection.
5. Full suite (root script order changes): browser coverage for file/HTTP boot, one preset per engine in Play, keyboard on chapter headers and sliders, mobile width. Evidence goes to `archive/lab-presets-worklog.md`.

## Acceptance and manual pass

Automated: unique IDs, exact validation, stable targets, independent buffers, fractional snapping (1-a/1-c/qwen), four controls per point (1-e), disabled controls, chapter sample boundaries, live state after upstream edits, seals never cleared, reset baselines, edit gating outside the current chapter, finish/success/assisted, busy rejection, resume after Back to lab.

Manual pass: preview text matches observed behaviour; seed and settings identifiable; every chapter header shows a color and percentage at all times; an upstream edit visibly repaints downstream headers; frozen columns read as frozen; Seal & next and Finish are discoverable; keyboard focus follows chapter navigation; on a 390 px screen the play bar stays usable and the chapter headers scroll with the chart.
