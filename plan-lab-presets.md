# Curve laboratory examples — presets and sequential play

## Goal and boundaries

The Curve laboratory offers named, reproducible examples that can be explored with the existing full-curve tools or played one adjustment point at a time. A **preset** selects an engine, seed and supported configuration. A **scenario** is the sequential-play experience around that preset; it does not replace the engine's simulation or target generator.

Every registered engine is accessible. Gold run and Courier approach retain their own targets, scores and tool rules. Lab examples are not passed into `flightMission`: that model assumes eight points, three integer controls per point and the 1-b simulation, while the catalogue includes fractional controls, different lengths and 1-e's four controls per point.

The first release uses classic scripts and local data, works under both `file://` and HTTP, and requires no build, backend, account or external assets. Presets describe generated examples, not saved player sessions. Import/export, persistent progress and applying the flight minigame helper to other engines are outside this release.

## Entry and player flow

- Add an **Examples** selector inside Curve lab, with a short explanation and **Explore** / **Play** actions. Preserve the existing engine and configuration toolbar for custom work.
- Start with one validated curve preset for each registry entry: 1-b, 1-a, 1-e, 1-c A/B/C and qwen. Add a 1-b straight-line example and a sparse-3rd example to demonstrate existing capabilities. Titles describe behavior, not unverified difficulty.
- Selecting an example shows its engine, seed, point count, task, stage and sparsity before loading. Loading is explicit; merely browsing the selector does not destroy the active session.
- **Explore** loads a fresh zero-control session into the existing chart, slider grid, evidence panel and fit tools. Show/apply witness remain laboratory actions.
- **Play** loads the same target into a chapter-based view: point buttons, current and next error, current-point controls, reset-to-arrival, and a visible **Record & next** action. The last point has an explicit **Finish / record** action; clicking the current chapter may also record it.
- **Play current example** starts from the current laboratory configuration, including custom configurations, with zero player controls. Label this as a fresh attempt. It must reproduce the current target; it must not silently select a nearby built-in preset.
- **Inspect in lab** transfers the active play session and settings to exploration, retaining the attempt in memory. Returning without changes resumes it. Changes made in the lab explicitly start a new attempt rather than merging lab edits into old records.
- Changing engine, preset, seed or configuration starts a new attempt only through an explicit load/start action. Restart repeats the same example; a new seed is a separate action. Switching to Gold run or lab navigation alone does not discard an in-memory attempt.

## Preset data and reproducibility

`playground/presets.js` owns a small declarative catalogue and validation against `playgroundEngines()`. Each entry has a stable ID, title, explanation, engine ID, unsigned seed, and `{points, stage, task, subpoints}`. No functions, response matrices, copied targets or copied witnesses belong in the catalogue.

Use exact capability checks rather than the toolbar's nearest-supported fallback. A preset that asks for an unsupported point count, task, stage or sparse mode is an error, not a silently different example. Fixed-stage engines use their native stage. Choose supported point counts from each adapter rather than imposing eight or twelve on every engine.

A preset's seed and complete configuration reproduce its target for the current generator. Add compact target/witness regression fixtures for the curated entries so generator changes cannot silently redefine an example. If a generator intentionally changes, review the fixture and preset description together. Do not claim identical reproduction across arbitrary future generator revisions or offer durable share links in this release.

Label a manually altered configuration **Custom**. A preset is identified by its full configuration, not its display title or seed alone. Loading always creates independent arrays; editing an attempt never mutates catalogue data or another session.

## Shared session boundary

Keep `playground/registry.js` as the engine registry. A named `playground/example.js` owner resolves a preset or custom configuration, validates capabilities and creates an independent `{engine, config, session}` example. Both exploration and play use it. The factory delegates to the existing adapter `create` and `evaluate`; it never recreates native math.

Refine `playground/session.js` to accept an already-created example through a public load method and expose an explicit handoff for the active example. View code does not reach into its closure. Keep `playground/main.js` as composition only. Load all required native sources and adapters statically in root `index.html`; no dynamic fetch or imports are necessary.

Only hand the active example between controllers when no fit is running. Preserve the existing busy guard so an asynchronous laboratory fit cannot continue mutating a newly started play attempt. Mutations have one owner at a time.

## Sequential-play model

`playground/play-model.js` owns the active point, arrival settings, records, reset and chapter navigation. `playground/play-view.js` owns controls, point buttons and feedback; its CSS is scoped to the play view. These are generic laboratory features, not copies of flight's mission logic.

- Chapters are the session's ordered `points`, not a fixed count. Chapter k watches samples `[points[k], points[k+1])`, with the final chapter ending at `N`. Ignore any prefix before the first adjustment point in chapter scoring; keep it visible in the full-chart readout.
- Build controls by matching each descriptor's `x` to the current point. Support multiple controls of the same type and use descriptor names, ranges, steps and enabled flags. Never index controls as `point * 3 + type`; 1-e has two 3rd-type controls. Disabled controls stay disabled and zero.
- A change snaps to the descriptor's native step, clamps to its range, evaluates through the adapter and updates current and next feedback. Reuse result and scoring buffers; evaluation is input-driven, not a new frame loop.
- Report local maximum absolute error and matched samples / sample count, using the engine's strict `abs(error) < tolerance` rule. A chapter is matched only when every sample in its interval matches. Do not transplant flight's RMS-derived 85/100 threshold across engines with different scales.
- Record the measured local error, matched-sample count and matched status when leaving a point forward or explicitly recording it. A forward jump records each crossed chapter using its actual settings; the destination is left as-is. A backward visit changes focus and arrival baseline only: it preserves all records, colors, values and progress.
- An actual edit or reset invalidates records from the earliest changed point onward, because controls affect the future. Reset restores that chapter's arrival values, not zero or a witness. A no-op edit/reset does not erase records. Navigation after completion reopens editing without erasing scores.
- Show **Recorded X/Y** separately from **Matched X/Y**. A recorded poor chapter is not a solved chapter. Completion requires every chapter to have a record; success requires every recorded chapter to match. The final summary includes whole-curve maximum error so any unmatched prefix is visible.
- No availability lottery or minigame is imposed. Native engine availability and the selected sparse mask remain authoritative. Early chapters can legitimately lack a control type.
- Keep whole-curve auto/human fit and show/apply witness in Explore only. Existing `fit` resets or changes controls globally; calling it as a local play helper would break the current/previous-point promise. A future local assist needs its own scoped adapter contract and tests.

## Ownership and implementation slices

1. **Catalogue and example factory:** add `presets.js`, `example.js` and focused Node tests; validate all curated configurations, deterministic creation and witness replay within each adapter's rounding bound. Review descriptive names against measured behavior before publishing them.
2. **Explore access:** wire the selector and explicit load action into the toolbar/session boundary, keeping current custom controls intact. Update script order, composition and the ownership map in `AGENTS.md`.
3. **Play model:** implement descriptor-driven chapter control/scoring and record lifecycle with focused tests for every engine. Prove that merely visiting earlier points preserves records and that actual changes invalidate downstream records.
4. **Play view and handoff:** add the scoped view, clear record/next/finish actions, mode switching and lab inspection without copying simulation or controller internals.
5. **Completion validation:** run the full suite because root composition and script order change; add browser coverage for file and HTTP boot, keyboard use and mobile layout. Keep implementation evidence in `archive/lab-presets-worklog.md`, not in this design.

## Acceptance and manual pass

Automated checks cover unique preset IDs, exact capability validation, stable generation, zero initial controls, independent session buffers, witness reachability and evidence still scoped to the generated target. Test fractional step snapping (1-a/1-c/qwen), four controls per point (1-e), sparse disabled controls, chapter sample boundaries, invalid navigation, forward jumps, record preservation on backward visits, downstream invalidation on edits, reset baselines and completion/revisit behavior. Test busy-fit handoff rejection and unchanged resumption after inspection.

Browser smoke loads at least one preset per engine, enters Play, edits a control, records a chapter, revisits it, inspects in lab and returns. Cover final recording, restart/new seed, explicit-load behavior, switching Gold/lab/play, and `file://` without network requests.

Manual pass: confirm example descriptions match the observed effects; the seed and settings are easy to identify; current/next errors respond causally; extra and fractional controls remain usable; unavailable tools are explained; recorded and matched counts are distinct; prior chapter colors survive a visit; finish is discoverable; keyboard focus follows chapter navigation; and the layout fits a narrow screen without hiding the record action.
