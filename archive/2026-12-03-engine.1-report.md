

## Verdict on plan-playground.md rewrite: good — it's substance, not rephrasing

I fetched the missing history (the repo was shallow) and diffed `plan-playground.md` at 2aca0aa (before) vs 3b07342 (the rewrite). Whole-text rewrite yes, but every difference I traced is a real design correction, not prose churn:

1. **Evidence model fixed.** The old plan promised a green "certified: needs all 3" badge — mathematically wrong: 1-b only proves ① and ①+② impossible *for one target*, and 1-e's 0.94/0.88 are experimental rates, not certification. The rewrite scopes evidence per target, caps → "unknown". The implemented `e1b.js` evidence text follows this exactly.
2. **Subpoints order fixed.** Old plan generated the level, *then* disabled ~70% of ③ points — the witness could use disabled points and the old proof was invalidated. Rewrite: mask witness → rebuild target → recompute evidence. That's what's implemented and tested.
3. **Contract upgraded** from a per-type controls dict to flat control descriptors + session buffers + async fit with yielding — required for multichannel 1-e later; matches `playground/contract.md`.
4. **Repo-law compliance.** AGENTS.md requires `plan*.md` to be a standalone design artifact with no chat references; the old one had "(from the request)", "proposed", "decisions to confirm". Those are gone.

**One deviation you should know about:** the rewrite changed delivery order from the previous agent's "1-e spine first" to **1-b first → 1-a → 1-e (engine.2)**. It matches your own notes (1-b = best GUI/math, 1-e = "most up to date"), and 1-e keeps its role as shared sim source for skins — but it was never explicitly confirmed. Nothing is lost; say the word if you'd rather have 1-e first and I'll reorder.

Small gaps I found and fixed in place: session's "Searching **integer** controls…" message leaked 1-b specifics (1-a steps by 0.1); the static help text described only 1-b's math — now engine-agnostic; plan §8 "exact witness replay" now says "or within a native generator's documented target rounding" (1-a rounds targets to 0.001).

## Continued implementation — engine.1 done (4 commits, pushed)

- **`e1a.js`** — adapter over 1-a's real `model/rng/generator` (no copied simulation). Dense levels keep the generator's own rounded target so its checks *describe exactly that target*; only the 30%-sparse retarget recomputes the three checks (+165 ms on masked creates). Fit: left-to-right greedy using 1-a's 1:1 impulse kernel for the 1st control, stepped candidate grids, refinement sweeps capped at 16 — never reads the witness.
- **Switching** — session sanitizes config per capabilities (stageless → stage 3, unsupported task/points fall back); toolbar rebuilds the Adjustments select per engine and disables Task/Adjustments for 1-a; slider quantization rounds to the step's decimals so 0.1-step values display clean.
- **Audit finding** (the gate AGENTS.md requires before loading a second native source): the only global clash is `mulberry32`, declared twice — legal for functions, last-loaded wins, and I verified byte-identical output: 1-b levels/proofs unchanged after loading 1-a. Recorded in findings.
- **Validation:** `npm test` — contract `sessions=322 fits=106 max_generation_ms=376 max_fit_ms=1641` (that worst fit is the contract-only ①+② sparse case grinding the full sweep cap on an impossible target; playable masks ≤0.45 s, every sweep yields); browser smoke including an engine-switch round trip back to a bit-identical 1-b state, `page_errors=0 external_requests=0`.

**Next step (per plan):** engine.2 — audit 1-e's dependency call graph (rng/sim/skin/solver/level, including turn helpers) and adapt its multichannel controls behind the flat contract.