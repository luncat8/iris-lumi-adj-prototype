# plan 1.5 — Lumi breeding (example 5, generalized fit)

Breeding a bioluminescent creature ("lumi") toward a requested glow over generations. Points are generations. Two channels (`C = 2`): `h` glow hue, `b` glow brightness.

## 1. why this example fits the engine best

Each canonical adj type is a real biological process with the same math shape, so the fiction explains the rules instead of hiding them:

| engine rule | breeding meaning |
|---|---|
| 1st: 30% hybrid onset now, full at F1 (`d = 1`), ×10 smaller in 3 steps, 10% stays | a cross with a donor parent: immediate partial hybrid glow, peak expression in F1 offspring, dilution by back-crossing, and a 10% permanent heritable gain |
| 1st integer, ±3 | donors are discrete animals in a seed bank |
| 2nd: slope from the next point | directional selection: picking the brightest each generation shifts the line steadily, starting with the next generation |
| 2nd beat, quadratic in strength, self-amplifying | over-selection causes boom-bust cycles (inbreeding, population swings) that grow if not handled |
| 3rd: absorbs transients + fine trim | stabilizing selection (culls the extremes, damps swings) and gene editing (precise small correction) |
| future-only | biology: you cannot change ancestors |
| back max 1 point | frozen seed stock: the previous generation can be thawed and redone, older stock is gone |
| unlock windows | lab grows: selection pens at generation 4, editing lab at generation 9 |
| long curves | breeding programmes are naturally long (40–60 generations) |

It also supports both draft ideas at once: **range** (donors cannot reach far hues alone, selection must carry the line there) and **precision** (only editing reaches the exact requested glow).

## 2. adj mapping

### 1st: donor cross

Controls: donor card from the seed bank (7 visible donors per generation) or "no cross" `(0, 0)`.
The 7 donors at generation `x` are derived deterministically as a pure function of `(level.seed, x)` (never advancing mutable RNG state) so `randomControls`, UI rendering, `solverAuto`, and `solverHuman` always inspect the exact same donor set. Each donor has a visible appearance (glow colour and brightness relative to the current line) and hidden ints `a1.h, a1.b` in −3..3. The appearance shows the sign and rough size truthfully, so reading the creature is the skill.

Candidates: `skin.candidates(game, 1, x)` returns `"no cross"` `(0, 0)` + the 7 seeded `(a1.h, a1.b)` donor tuples of generation `x`.

### 2nd: selection pressure

Controls: two sliders "select bluer ↔ redder" (`a2.h`) and "select brighter ↔ dimmer" (`a2.b`), −1..1.

### 3rd: stabilizing + editing

Controls: cull extremes (`0..5` -> `a3f` for both channels, `0..0.4` by `0.08`, capped at `40%` herd cull per plan 0.1 step 7) and gene edit (two fine knobs `a3t.h`, `a3t.b`, −0.3..0.3).
Optional minigame for the edit (`mg-edit.js`, plan 0.1 contract): align a guide sequence to a target site in a scrolling strand; `p` from offset error and mismatches.

## 3. indicators

Creature renderer (`lumi.js`, canvas): jellyfish-like bell + tentacles with radial glow.
- glow hue from `y.h`, brightness/radius from `y.b`.
- **flicker** amplitude ∝ shadow beat magnitude `|z|` per channel: the hidden 2nd oscillation is visible as an unstable, pulsing glow before it shows up as wrong colour. This is the main readable warning that 3rd is needed.
- small herd row (last 5 generations) under the main creature: shows the trend, so the slope (2nd) is readable.
- solved generation: calm steady glow, small sparkle.

## 4. reveal and hints

- client order card: requested glow swatch and brightness. Exact target is shown only at milestone generations (every 4th); between milestones the card shows the trend ("client wants it bluer over time").
- breeder's notes: `result` hint by default ("line drifts too red"), `adj` hint as easy mode ("pressure toward blue is too strong").

## 5. finale

| tier | condition | result |
|---|---|---|
| new variety | solved ≥ 0.85, milestones all solved | named Iris-Lumi variety, registry card with the final creature |
| close match | solved ≥ 0.6 | sold as "hobby line" |
| muddy line | solved < 0.6 | dim, off-colour creature |
| line collapse | shadow beat runaway at the end | flickering herd dies out |

## 6. files

| file | owns | edit for |
|---|---|---|
| skin-lumi.js | donor generation, map, candidates, order card, hints text, finale | breeding balance and fiction |
| lumi.js | creature and herd renderer | creature visuals |
| mg-edit.js | gene edit minigame | edit puzzle |

## 7. steps

1. `skin-lumi.js` pure `(seed, x)` donor table + map + `skin.candidates` + `randomControls` at `N = 40`; `solvability.js`, `recovery.js`, and `human.js` pass plan 0.1 / 0.2 acceptance.
2. `lumi.js` renderer + herd row + F1 breeding preview cue -> visual check with curves on.
3. order card, hints, turn mode with seed-stock `back-1` -> visual check with curves off.
4. `mg-edit.js` -> visual check.
5. finale, long-curve (`N = 40, 60`) solvability/recovery/human logs, worklog.

## 8. validation

- L1: `solvability.js`, `recovery.js`, and `human.js` at `N = 40` and `N = 60` (`solved` in `0.70..0.90`, `win < 0.60`, `recovery` median `2..3`).
- manual pass list:
  - a bright donor gives immediate partial hybrid shift (`0.3×`), peaks in F1 (`1.0×`), and dilutes over ~3 back-crosses to a 10% permanent gain.
  - strong selection pushes the herd row steadily; after a few generations the glow starts to flicker more and more.
  - culling at the next generation calms the flicker.
  - with curves hidden, creature + herd + order card are enough to play.
  - thawing seed stock redoes exactly one generation.

## 9. open questions

- add a third channel (pattern regularity of the bell) once two channels feel good?
- donor cards: fixed bank per level or new random donors per generation (current choice)?
