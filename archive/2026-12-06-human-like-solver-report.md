### 1. Human-like Solver & Game Balance Audit Across All 7 Engines

Auditing all seven playground engines (`1-b`, `1-a`, `1-e`, `1-cA`, `1-cB`, `1-cC`, `qwen`) confirmed the hypothesis: wherever `human` achieved 100% per-point perfection, it exposed **over-strong brute-force/oracle solvers**, **zero-grinding inside phases**, or **under-tuned generators** — while two other engines had non-human global/zeroed-future searches.

Every engine's `human` strategy now follows the same bounded typical-player model:
- **Causal left-to-right**, one point at a time, phase order **`1st → 2nd → 3rd`**.
- **Single control at a time**, dragged **outward step-by-step** from its current value (never multi-control 2D/3D Cartesian grids or analytical `1st` oracles).
- **Satisficing**: skips a control if its watched window is already within tolerance, and stops probing outward as soon as tolerance is reached instead of grinding errors to zero.
- **1 retry + bounded `back-1`**: retries `x` once if unsolved; on a large miss (`>= 2..3 * tol`), adjusts `x - 1` watching `[x - 1, x]` and re-settles `x`.

#### Measured Before / After (`stage = 3`, curve mode, full mask `7`)

| Engine | Before `human` (`win` / `matched` / `exact0`) | Root Issue Found | Fix Applied | After `human` (`win` / `matched` / `exact0`) | After `auto` (`win` / `matched`) |
|---|---|---|---|---|---|
| **`1-b`** | `1.00` / `1.000` / `1.000` | `human` ran a **3,610-combo 3D joint brute force** per segment, hiding simultaneous `2nd+3rd` collisions in `randomParams` (`0.564` under single-slider play). | Added outward-satisficing `humanStep`/`humanFit`; paced stage-3 `randomParams` (`2nd`/`3rd` unlocks & collision rate) while keeping **40/40 exhaustive `prove` rejection** of `1st` and `1st+2nd` (`verify.mjs`). | `0.40` / `0.840` / `0.452` | `1.00` / `1.000` |
| **`1-a`** | `1.00` / `1.000` / `0.083` | **Both solver too strong and game too easy**: solver used analytical `v1` + 2D `(v2, s)` full-curve search, and `R1 = ±9 (step 0.1)`, `R3 = 0..1` let **`1st+3rd` pass 50/50** without `2nd` (even a myopic human hit `1.000`). | Balanced `R1 = -4..4 (step 0.5)`, `R3 = 0..0.6`, stronger `w2`, and gated `generatePuzzle` on **`only1` + `only12` + `only13`** (`0` degraded); replaced `human` with outward satisficing and added `v1`-suffix re-derivation to `auto`. | `0.00` / `0.794` / `0.083` | `0.73` / `0.978` |
| **`1-e`** | `0.25` / `0.919` / `0.425` (`band2=0.007 < auto 0.038`) | Phase search lacked an early-solved guard (grinding `band2` cleaner than `solverAuto`), searched `186` 2D `(a3f, a3t)` pairs jointly, and ran `back-1` on `x - 1` alone without re-settling `x` (`max = 1.164`). | Single-control outward satisficing in `solverHuman`, early skip when watched loss `< 1`, and `[x - 1, x + 1)` `back-1` + re-pass `x` (`max` cut `1.164 → 0.598`). | `0.05` / `0.885` / `0.321` | `0.27` / `0.944` |
| **`1-cA`** | `0.00` / `0.813` / `0.156` | `human` ran a 6-probe surface + 10-step zeroed-future window (`playground1cConstruct`); stale `gainsKnown` also hurt `auto`. | Causal outward-satisficing `human`; invalidated `gainsKnown[x..N-1]` when `c[x]` moves in `auto`. | `0.27` / `0.896` / `0.421` | `0.27` / `0.90+` |
| **`1-cB`** | `0.00` / `0.644` / `0.194` | Same zeroed-future construction + stale nonlinear gain cache (`auto` had dropped to `0.450`). | Causal outward-satisficing `human` + downstream gain invalidation (`auto` `0.450 → 0.762`). | `0.00` / `0.700` / `0.313` | `0.00` / `0.762` |
| **`1-cC`** | `0.00` / `0.788` / `0.156` | Same zeroed-future construction + variable-speed downstream gain staleness (`auto` was `0.487`). | Causal outward-satisficing `human` + downstream gain invalidation (`auto` `0.487 → 0.867`). | `0.13` / `0.854` / `0.421` | `0.13` / `0.867` |
| **`qwen`** | `0.00` / `0.410` / `0.030` | `human` swept all 40 `1st` points, then all 40 `2nd`, then all 40 `3rd` (not causal per-point play), and `Q3_computeCurves` allocated 6 arrays per probe. | Causal `x = 0..39` outward-satisficing `human` + `auto` sweeps with downstream `a1` re-pinning + zero-alloc `Q3_simulateTo` (~100× faster: `12 ms/seed`). | `0.00` / `0.775` / `0.175` | `0.07` / `0.827` |

*(Also cleaned up previous-task compliance items in `eqwen.js`, `game.js`, `index.html`, `browser.js`, `playground/contract.md`, and `AGENTS.md`: preallocated `s.native` typed buffers, removed dev-process comments in HTML/source headers, and fixed tab indentation.)*

---

### 2. Review & Improvements to Next Plans

Reviewed `plan-playground.md` and all five `prototype/1/1-e` next-step plans (`plan-0.2`, `1.1`, `1.3`, `1.4`, `1.5`):

- **`prototype/1/1-e/plan-0.2-playability.md`**:
  - Updated §2–§5 to specify single-control outward satisficing, `[x-1, x]` `back-1` + re-settling `x`, `win`/`exact0` metrics (now live in `experiments/human.js`), and the **upper-bound perfection rule** (`win ≈ 1.0` or high `exact0` signals solver over-strength or generator triviality).
  - Added the **turn-mode `2nd` observability invariant**: since `a2[x]` acts starting at `x + 1` and has zero authority at `x`, hidden-curve turn-mode skins must expose a 1-step forward cue or outgoing `x + 1` preview so players do not adjust `2nd` blind while `solverHuman` scores `x + 1`.
  - Specified `skin.candidates(game, type, x) -> { ids, tuples }` so shuffled cards (`1.1`), stateful 3-coin budgets + coupled `Th + Pr + Co = 1` simplexes (`1.3`), and multi-trait donor banks (`1.5`) share one uniform solver contract.
- **`prototype/1/1-e/plan-1.1-journey.md`**:
  - Fixed `3rd` damping tools from `0..1 by 0.2` to **`0..0.4 by 0.08`**, matching `plan 0.1` step 7's `0.4` cap so single-point absorption cannot bypass the 2–3 step `back-1` recovery rule.
  - Added a next-stop itinerary/light cue to Photo Album alongside its current-stop postcard so `2nd` has observable signal (matching Gold Hunt's geologist rumour), and added `cards.js` + `human.js` / `recovery.js` gates.
- **`prototype/1/1-e/plan-1.3-lab.md`**:
  - Enforced the 3-coin `purse` cap in both `randomControls` (witness generation) and stateful `skin.candidates(game, 1, x)`, capped `a3f` at `0.4`, specified 66-tuple simplex candidate ordering, and added `human.js` checks across imperfect DNA minigame accuracy (`p = 0.75..1.0`).
- **`prototype/1/1-e/plan-1.4-petri.md`**:
  - **Fixed dead-UI micro-photo**: `err[x]` and `z[x]` do not change when adjusting `a2[x]`; the micro-photo now previews the **outgoing picked subculture (`x + 1`)** so focus `F` and stain `S` respond live in turn mode.
  - Added neutral `"basal agar"` `(0, 0, 0)` + bidirectional `a1.t` reach (preventing one-way upward trait drift) and capped antifungal/antibiotic `a3f` doses at `0.4` (`0.08 * d`).
- **`prototype/1/1-e/plan-1.5-lumi-breeding.md`**:
  - Aligned §1 and §8 with `sim.js`'s actual `ONSET = 0.3` kernel (`30%` immediate hybrid glow, `100%` in F1, ×10 back-cross dilution, `10%` permanent gain), made each generation's 7-donor bank a pure function of `(level.seed, x)`, and capped herd culling `a3f` at `0.4`.
- **`plan-playground.md` & `playground/contract.md`**:
  - Documented all 7 engine adapters, `human` vs `auto` contract semantics, `qwen` greedy subset evidence, and classic-script namespace hygiene in standalone design form.

---

### Validation Summary
- `git diff --check` and `node --check` on all touched files: **pass**.
- `1-b`: `node prototype/1/1-b/scripts/verify.mjs 40` — **40/40 proven** subset rejections across `K = 8, 12, 24`, `0` inconsistencies.
- `1-e`: `sim_smoke.js` (`6/6`), `dom_smoke.js` (`5/5`), `solvability.js` (`all=0.93`), `recovery.js` (`median=2, 1step=0.18, fail=0.00`), `human.js` (`solved=0.89, win=0.05, exact0=0.321, max=0.598`).
- Root playground & standalone prototypes: `npm test` (`contract_pass=1 sessions=414 fits=188`, `browser_pass=1 page_errors=0 external_requests=0`) plus standalone `file://` Chromium boot across `1-a`, `1-b`, `1-c`, `1-e`, and `2-qwen-3.8-max` (`errors=0`).

**Suggested next step:** Implement `skin.candidates(game, type, x)` (`{ ids, tuples }`) in `prototype/1/1-e/solver.js` (`plan 0.2` step 1) together with `prototype/1/1-e/cards.js`, then build and validate the `plan 1.1` Gold Hunt and Photo Album skins against `solvability.js`, `recovery.js`, and `human.js`.