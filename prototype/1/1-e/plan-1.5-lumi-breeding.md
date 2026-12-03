# plan 1.5 — Lumi breeding (example 5, generalized fit)

Breeding a bioluminescent creature ("lumi") toward a requested glow over generations. Points are generations. Two channels (`C = 2`): `h` glow hue, `b` glow brightness.

## 1. why this example fits the engine best

Each canonical adj type is a real biological process with the same math shape, so the fiction explains the rules instead of hiding them:

| engine rule | breeding meaning |
|---|---|
| 1st: full effect now, x10 smaller in 3 points, 10% stays | a cross with a donor parent: offspring show the donor trait, then it dilutes by back-crossing; a small part stays heritable forever (regression to the mean) |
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

Controls: donor card from the seed bank (7 visible donors per generation, seeded) or "no cross".
Each donor has a visible appearance (glow colour and brightness relative to the current line) and hidden ints `a1.h, a1.b` in −3..3. The appearance shows the sign and rough size truthfully, so reading the creature is the skill.

Candidates: the 7 donors of that generation + no cross.

### 2nd: selection pressure

Controls: two sliders "select bluer ↔ redder" (`a2.h`) and "select brighter ↔ dimmer" (`a2.b`), −1..1.

### 3rd: stabilizing + editing

Controls: cull extremes (0..5 -> `a3f` for both channels, 0..1 by 0.2) and gene edit (two fine knobs `a3t.h`, `a3t.b`, −0.3..0.3).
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

1. skin-lumi.js map + candidates + randomControls with N = 40; solvability passes plan 0.1 acceptance.
2. lumi.js renderer + herd row -> visual check with curves on.
3. order card, hints, turn mode with seed-stock back-1 -> visual check with curves off.
4. mg-edit.js -> visual check.
5. finale, recovery experiment, worklog.

## 8. validation

- L1: solvability at N = 40 and N = 60 (long curve stays solvable; band 3 grows, acceptance unchanged).
- manual pass list:
  - a bright donor makes the next generation glow brighter, then it fades over ~3 generations to a small permanent gain.
  - strong selection pushes the herd row steadily; after a few generations the glow starts to flicker more and more.
  - culling at the next generation calms the flicker.
  - with curves hidden, creature + herd + order card are enough to play.
  - thawing seed stock redoes exactly one generation.

## 9. open questions

- add a third channel (pattern regularity of the bell) once two channels feel good?
- donor cards: fixed bank per level or new random donors per generation (current choice)?
