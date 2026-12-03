# plan 1.3 — research lab: tool, balance sliders, DNA minigame (example 3)

Two channels (`C = 2`): `k` = knowledge (how well our theory matches nature), `e` = evidence (how much solid data supports it). Points are research months. This skin is the minigame-heavy example: every 3rd-adj point is played as a DNA building minigame.

## 1. adj mapping

### 1st: tool of the month

Controls: tool choice (3 cards) + approach toggle (confirm / refute hypothesis) + intensity (1..3 hours-per-day steps).

| tool | `a1.k` | `a1.e` | extra |
|---|---|---|---|
| microscope | 1 | 1 | precise, cheap |
| bioreactor | 0 | 2 | strong evidence, no insight |
| purse (buy competitor's results) | 2 | 0 | reveals target at the next 2 points; costs 1 coin of 3 per game |

`a1.c = clamp(round(weight.c * intensity * sign), −3, 3)`, `sign` = +1 confirm, −1 refute. Candidates for the solver: 3 tools × 2 signs × 3 intensities + "rest" (0, 0).

Why the purse is fair: strong `k` jump plus partial reveal, but limited coins and no `e` — buying conclusions without evidence leaves `e` behind the target.

### 2nd: three balance sliders

Controls: theory study `Th`, practical experiments `Pr`, own conclusions `Co`, constrained to `Th + Pr + Co = 1` (simplex widget in sliders.js: dragging one rescales the other two proportionally).

Mapped to two values:
- `a2 = Pr − Th` on both channels with weights `k: 0.6`, `e: 1.0` (practice drives evidence harder than knowledge).
- `a2r = 2 · (1 − Co)` clamped to 0..2: developing own conclusions reduces the self-amplifying beat (more stable direction), neglecting them makes the 2nd wild.

Candidates: simplex grid with step 0.1 (66 points).

Design point: the player cannot have a strong slope and a calm beat at the same time — `Co` costs `Pr`/`Th` share. This is the "balance" of the draft.

### 3rd: DNA minigame per point

Controls: `a3f` (sequence stability) and `a3t` (fine correction), per channel `k` and `e` with shared `a3f`, separate `a3t`.

Played through the plan 0.1 minigame contract:
- `ideal` = solverBest for 3rd at x; `current` = 0 (no correction) or the previous month's value.
- result = `ideal + (current − ideal) · residual(p)`.

DNA minigame (`mg-dna.js`):
- a strand of `n` slots on the left is given (A/T/G/C, seeded); the player drags blocks onto the right strand.
- correct pairs (A–T, G–C) bend the rendered double helix into a smooth regular twist; wrong pairs kink it. A visually good-looking helix is the success signal — no score number on screen.
- `n` grows with x: 6 at month 9, +1 per 2 months, max 14. Move limit `n + 2`; blocks of a pair are hidden until placed (memory element) from month 15, so late months are not easy.
- `p = correct pairs / n`, multiplied by 0.8 if the move limit is exceeded.
- residual table: `p=1 -> 0`, `0.9 -> 0.1`, `0.75 -> 0.3`, `0.5 -> 0.6`, `0 -> 1`.

## 2. indicator

Lab notebook page per month (canvas):
- `k` channel -> hypothesis diagram: clean arrows when `|err.k| < tol`, crossed-out boxes when too high (over-claimed), empty boxes when too low.
- `e` channel -> data plot inside the page: tight scatter when good; scatter spread ∝ |err.e|; outliers when shadow beat is large.
- reviewer stamp on solved months.

## 3. reveal and hints

- standing reveal: journal call text gives the target trend for the next 3 months per channel, sign only ("the field expects stronger evidence").
- purse: exact target values of the next 2 months appear as a competitor's preprint figure.
- hints: `adj` mode, from the lab mentor; available once per 3 months.

## 4. finale

| tier | condition | result |
|---|---|---|
| own theory | solved ≥ 0.85, purse used ≤ 1 | "Our theory published" — cover figure is the last DNA helix |
| publication | solved ≥ 0.6 | paper accepted with revisions |
| scooped | coins spent = 3 and solved < 0.85 | competitor publishes first |
| retraction | max `|err.e|` > 8·tol at the end | evidence did not hold |

## 5. files

| file | owns | edit for |
|---|---|---|
| skin-lab.js | lab tables, map, notebook renderer, finale, coin budget | lab fiction and balance |
| mg-dna.js | DNA minigame DOM and scoring | DNA puzzle |

The simplex widget belongs to sliders.js (plan 0.1 control kind `simplex`).

## 6. steps

1. skin-lab.js map + candidates + randomControls; solvability with 3rd solved by solver (minigame bypassed, `p = 1`) passes plan 0.1 acceptance.
2. experiment: solvability with simulated players `p ∈ {1, 0.9, 0.75}` for 3rd; log solved fraction per p.
3. notebook renderer + reveal -> visual check.
4. mg-dna.js -> visual check of helix feedback.
5. finale, worklog.

## 7. validation

- L1: solvability (`p = 1`) within acceptance; `p = 0.75` should still reach solved ≥ 0.6 — an imperfect DNA player can publish, a perfect one gets the own theory tier.
- manual pass list:
  - purse visibly jumps the hypothesis diagram and shows the competitor figure.
  - simplex: pulling `Co` up calms the scatter wobble over the next months but slows progress.
  - a fully correct helix looks regular and smooth; one wrong pair is visibly kinked.
  - DNA at month 20 is hard but doable within the move limit.

## 8. open questions

- coins: fixed 3 per game, or earned by solved months?
- should the DNA minigame also appear for 1st/2nd occasionally (draft: any adj may be a minigame), or stay a 3rd-only signature?
