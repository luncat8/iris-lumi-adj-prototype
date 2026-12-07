# AGENTS.md

these are not strict rules, use best.

## style

- use a single tab indentation. LF end.
const $ = id => document.getElementById(id);
- avoid deep nesting of braces { } and long if-else; flatten with early returns, helper functions, or flat data tables.
- avoid duplication of code.
- avoid allocations in the hot path (per-frame loop, sim, render): no new {}, [], object literals, closures, or string concat in the frame loop; reuse preallocated buffers / typed arrays / scratch objects; allocate once at setup, mutate in place per frame.
- comments say why and decisions only. what-code-does belongs in names.
- 0-2 comments per function is normal. 3+ usually means names or structure are wrong — rename or restructure, don't comment.
- no banners, no commented-out code, no TODOs in code — that goes to plan or findings instead.

good:
	// 2x step: halves samples, still >60fps (plan 0.3, log 11-02)
not good:
	// increment i
	// loop over items

- no legacy support, no old versions, no outdated browsers, no leftovers and no over protecting from unreal edge cases. we need clean architecture.

good:
obj.action(obj.data)
obj.data.action()

not good:
getObj().data().action()

## runtime

- file:// friendly, classic <script> tags, no modules, no build.
- guard module.exports so files also run under node.
- no internet links: vendor any lib as a local js file.

## architecture

- index.html defines script load order. plain top-level globals, no per-file IIFE, no modules.
- one composer file owns root, $, shared objects and the boot tail. it implements nothing.
- feature files own their state and DOM refs. never reach into another file's internals.
- shared code gets a named owner. no junk drawers: no state.js, utils.js, misc.js, common.js.
- no definition-time cross-file reads: other files' code is called from inside functions only.
- top-level names must not collide with index.html ids (window[id] binding). check before adding any global. on collision: rename the newer binding; collision patterns -> findings.

## files

- every source file starts with a 1-2 line header:
	// owns: input handling and rebinding
	// edit for: key maps, bind changes
- relevance is decided from head -12. never read a full file just to learn what it is.

- keep this map updated when ownership changes:
	playground/main.js — composition and boot wiring; index.html owns script order.
	flight/index.html / flight.css — standalone courier mission shell and responsive cockpit.
	flight/model.js / flight/view.js — courier scenario, tool availability and minigame assist / controls, telemetry and messages.
	example5/index.html / style.css — independent Bellmaker’s Night game shell and responsive presentation.
	example5/model.js — authored rhythm, three adjustment effects, escapement minigame and progression.
	example5/audio.js — local archive/current chime playback.
	example5/view.js / main.js — accessible game interface and composition-only action wiring.
	example5/test.js / browser-test.js — standalone model contract and file/HTTP browser smoke.
	playground/gold-river.js — seeded gold-specific 1-b target generation; native simulation stays shared.
	playground/gold-model.js — gold-run rules, recovery scoring, local redo and progression.
	playground/gold-view.js / gold.css — gold gameplay controls, sluice visualization and mode navigation.
	playground/session.js — active session, explore/play mode, edit gating, user actions, render orchestration.
	playground/registry.js — runnable engine catalogue.
	playground/presets.js — curated lab examples, exact capability validation, preset matching.
	playground/designer.js — preset-driven 1-b math orchestration, legal-witness analysis and recommendations.
	playground/designer-model.js — slider capture, per-field/group locks and bounded tuning.
	playground/designer-session.js — authored-preset session mapping and fitting.
	playground/designer-view.js — lab authoring controls, lock table and proposal review.
	playground/play-model.js / play-view.js — chapter play over a lab session (focus, seals, live chapter alignment) / play bar and summary.
	playground/engines/e1b.js — native 1-b adapter, exhaustive/witness evidence, human/auto fit.
	playground/engines/e1a.js — native 1-a adapter, heuristic subset evidence, human/auto fit.
	playground/engines/e1e.js — native 1-e debug-skin adapter, experimental evidence, human/auto fit.
	playground/engines/e1c.js — native 1-c A/B/C adapters, witness evidence, human/auto fit.
	playground/engines/eqwen.js — native qwen (`Q3_`) adapter, greedy subset evidence, human/auto fit.
	playground/colors.js / subpoints.js — numeric palette / seeded availability masks.
	playground/gui-chart.js — canvas, scales, geometry and point readout.
	playground/gui-grid.js / gui-slider.js — aligned columns and chapter headers / stepped input, ghosts and external freeze.
	playground/gui-toolbar.js — toolbar events, examples row, options, stats and evidence.
	playground/style.css — root layout and control appearance.
	playground/test/ — HTML-derived VM contract tests and real-browser smoke.
- new code goes to its owner, never appended "because the file is already there". no owner exists -> new file + header + map entry.
- Keep files under ~600 lines where practical. Go beyond that only with a reason
- moves are pure moves: contiguous ranges, snap to enclosing declarations, no behavior change.
- refactor or dedup mixed into a move = defect. separate plan, record the idea as a finding.

- findings-pitfalls-skills.md — notes and pitfalls for LLM agents. write here if found a good way to do something.
- archive/ — implemented plans, worklogs.

## plans

- plan*.md is NOT the implementation log. final plan = standalone design artifact, written as if implemented today: no references to chat, to what was tried, or to what was done. usable for a fork or reimplementation.
- plan numbers (0.1, gui.1) identify subjects, not version or execution order. ok to continue old numbers by subject and implement in any useful order.
- drafts (0.1.x-draft.md) — human thoughts about goals and design. user prompts may be stored as drafts to keep a reference of the global task.

## worklogs

- worklog = index + evidence, not a diary. it has two future readers: the agent bisecting a regression into this change, and whoever forks or reimplements.
- worklog is named after its plan: archive/0.1.0-plan.md -> archive/0.1.0-worklog.md.
- entry <= 15 lines:
	plan id
	changed: file + nature (move/feature/fix), one line each
	validation: what ran, result, key numbers
	decisions and why — the only part anyone rereads
	pitfalls: one line here, full note in findings
	next step suggestion
- never record: plan restatement, attempt narrative, code walkthrough. git already has the diff.
- placement of process text:
	archive/ — how it was done
	findings — reusable lessons
	README — how to run only, <=10 lines, changes only when run instructions change
	in-game help / tooltips — written as if the product shipped today
- dev-process text anywhere else (README, in-game help, UI, tooltips) = defect.
- "we added a button to sum a and b" never exists outside archive/.

## experiments

- experiments/ — node measurement scripts, never loaded by the page.
- logs are machine format: fixed keys, fixed units, one line per metric.
	fps_pre=58 fps_post=61 step=2x plan=0.3
	a log a human must parse is a defect.
- comparison = a ~15-line node script: diff two logs by key, flag |delta| > 5%. conclusion (1 sentence + numbers) -> findings, raw stays in logs.
- keep only runs that produced a decision. prune the rest when the plan closes.

## validation

- scope = blast radius of the change. never "run everything to be safe".
	L0	node --check on touched files. every edit batch. seconds.
	L1	targeted smoke of the touched area (dom_smoke etc.). after a behavior change or a code move.
	L2	full suite + manual pass list. plan completion, handoff, or shared/boot files touched (index.html, load order, composer).
- leaf file touched -> L1 max. shared/boot touched -> L2.
- previous stage's validation stands until something it covers changes. no reruns to feel safe.
- batch checks at checkpoints, never per file inside one move. full tests after every work = CPU defect.
- manual pass list (what to verify by hand: look, sound, feel) lives in the plan.
- one file per commit (bisectable).

## workflow

- start work with review of the previous task: it was done by another agent and you can find a better way or real issues.
- same review polices compliance — comment budget, worklog format, placement. fix in place, one line in your own worklog. no test reruns: previous stage already validated it, rerun only what your fix itself touches.
- review the next step plan. improve it only with a concrete reason, then implement.
- record steps and validation in `archive/*-worklog.md` per `## worklogs`.
- end the job with a next step suggestion.

## sandbox

- git push returns "Invalid username or token" is ok, no need to investigate or report - i will apply manually

## current workstream

Root playground: native prototype math is shared, not copied; original prototypes remain independent.
Next engine adapter must pass the flat-control contract and audit classic-script global names before loading native sources.
Validation: `npm test`; browser smoke supports `CHROMIUM_PATH` or an npm-packaged Linux headless browser.

if something is not clear or you have better idea than draft - ask user with few variants, do not guess what user mean.


## housekeeping

- this file is editable law: a rule that produced a bad outcome gets fixed in place, never worked around.
- prune dead rules when a plan closes.
