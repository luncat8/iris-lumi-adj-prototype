# plan 1.4 — Petri dish (example 4, closest to real gameplay)

Curves are hidden from the player (the debug toggle shows them for testing). The player reads a Petri dish, a micro-photo and lab notes. Three channels (`C = 3`):

| channel | meaning | `err > 0` | `err < 0` |
|---|---|---|---|
| `g` growth | colony count and size | overcrowded, mold takes the surplus | slow growth, tiny colonies |
| `p` purity | share of our strain vs others | foreign species colonies | over-sterile: our strain also suppressed (pale, thin) |
| `t` trait | expression of the desired ability (colour) | mutated: colour shifted to saturated/odd hue | not expressed: colourless, translucent |

Points are dishes (one cultivation cycle each).

## 1. adj mapping

### 1st: environment (big influence)

Controls: temperature (int −3..3, shown as 22..40 °C in 3 °C steps around the strain optimum) and substrate (5 cards, including neutral basal agar so `ctrlReset` has a `(0, 0, 0)` rest state and trait `t` has bidirectional reach).

| control | `a1.g` | `a1.p` | `a1.t` |
|---|---|---|---|
| temperature step `T` | `T` | `−round(T/2)` (warm favours contaminants) | 0 |
| substrate: basal agar (rest) | 0 | 0 | 0 |
| substrate: nutrient agar | +1 | −1 | −1 |
| substrate: minimal medium | −1 | +1 | +1 |
| substrate: blood agar | +1 | −2 | 0 |
| substrate: chromogenic agar | 0 | 0 | +2 |

Sum per channel, clamp −3..3. Candidates: 7 × 5 = 35 tuples. Big deviation from target shows within the same dish (1st acts at its own point).

### 2nd: instruments (long range)

Controls: microscope focus (slider −1..1) and stain chemistry proportion (slider −1..1).

| control | `a2.g` | `a2.p` | `a2.t` |
|---|---|---|---|
| focus `F` | `0.5 F` | `F` | 0 |
| stain `S` | 0 | 0 | `S` |

Fiction for the long-range effect: better focus means better colony picking for the next dish, so the culture drifts in that direction from the next point on; overcorrected picking makes the line oscillate (2nd beat).

**Counting minigame every 3rd 2nd-adj point** (`mg-count.js`): instead of setting focus and stain directly, the micro-photo is shown at the ideal focus/stain blended with the current ones and the player answers how many of our microbes are in the photo (our strain = the target colour/shape; decoys = other species). `p = 1 − |answer − true| / true`, clamped to 0..1, then plan 0.1 residual table.

### 3rd: selective additives (minor parameters, fix troubles)

Controls: antifungal dose (0..5), antibiotic dose (0..5), fluorescence marker (−0.3..0.3 concentration offset), selective substrate supplement (−0.3..0.3). Damping stays capped at `0.4` (`0.08 * d`, plan 0.1 step 7) so a single dish cannot erase arbitrary upstream waves and `recovery` median stays `2..3`.

| control | effect |
|---|---|
| antifungal dose `d` (`0..5`) | `a3f.g = 0.08 d` (`0..0.4`, absorbs mold beats in growth) |
| antibiotic dose `d` (`0..5`) | `a3f.p = 0.08 d` (`0..0.4`, absorbs contamination beats in purity) |
| fluorescence marker `m` | `a3t.t = m`, and `a3f.t = 0.2` whenever `m ≠ 0` (marked cells are picked reliably) |
| selective supplement `u` | `a3t.g = u`, `a3t.p = u/2` (if `human.js` shows purity trim starvation, expose an independent chelating rinse for `a3t.p`) |

A good 3rd solve compensates earlier errors: the dish looks pastel and clean again.

## 2. indicators

### Petri dish (main indicator, every point)

Canvas circle, agar tinted by substrate. Colony positions are seeded per level so a change of state reads as growth, not as reshuffle.
- colonies of our strain: count `= clamp(round(target count + err.g · 4), 0, 30)`, radius from `y.g`; colour = target rgba blended toward grey by `−err.t` or toward saturated odd hue by `+err.t`.
- mold: fuzzy grey-green blobs, coverage ∝ `max(0, err.g − tol)` and the growth shadow beat `|z.g|`.
- foreign colonies: small yellow / white dots, count ∝ `max(0, err.p − tol)`.
- all channels within tol: few round pastel colonies, clean agar — the "all good" signal.

### Micro-photo (outgoing subculture preview for 2nd)

Because `a2[x]` updates the outgoing state at `x + 1` and has zero effect on `err[x]` or `z[x]`, the micro-photo renders the **picked subculture heading into dish `x + 1`** (`err[x + 1]`, `z[x + 1]` when `x + 1 < N`) so dragging focus `F` and stain `S` gives live visual feedback in turn mode (plan 0.2 observability invariant):

- blur radius ∝ `|err.g[x + 1]| + |z.g[x + 1]|`.
- chromatic aberration ∝ `|z.t[x + 1]|`; desaturation ∝ `max(0, −err.t[x + 1])`.
- overlapping decoy cells ∝ `|err.p[x + 1]|`.
- good 2nd: clear, colourful subculture, cells easy to separate for the next dish.

### Target card (partial reveal)

Shown per dish: required colony colour as a swatch (e.g. rgba 0.9, 0.8, 0.8, 0.5 from `target.t`) and "1–3 colonies of ~2 cm" from `target.g`. Purity target is never shown (the player infers it from foreign colonies).

## 3. hints

Lab assistant notes, plan 0.1 hint modes, switchable in the toolbar for comparison:
- `adj`: "the incubator feels too warm", "try a finer focus" (direction to solverBest).
- `result`: "too many colonies", "colour too pale" (sign of err).
- default: `result`, because the dish already shows it and the note just names it; `adj` is the easy mode.

## 4. finale

| tier | condition | result |
|---|---|---|
| discovery | solved ≥ 0.8 and last 3 dishes solved | new strain isolated: pastel dish + fluorescent micro-photo |
| messy result | solved ≥ 0.5 | mixed culture, "needs re-isolation" |
| failed | solved < 0.5 | overgrown dish |
| biohazard | final `err.p > 6·tol` or shadow beat runaway in any channel | contamination alarm screen |

## 5. files

| file | owns | edit for |
|---|---|---|
| skin-petri.js | petri tables, map, candidates, target card, hints text, finale | petri balance and fiction |
| dish.js | Petri dish and micro-photo canvas renderers | dish visuals |
| mg-count.js | counting minigame | counting puzzle |

The dish renderer is a separate owner because plan 1.5 may reuse its colony drawing; skin-petri.js stays tables + mapping.

## 6. steps

1. `skin-petri.js` map + `skin.candidates` + `randomControls`; `solvability.js`, `recovery.js`, and `human.js` pass plan 0.1 / 0.2 acceptance across all 3 channels (point solved only when all three are within `tol`).
2. `dish.js` dish renderer -> visual check with curves on (dish next to plot).
3. micro-photo outgoing-subculture (`x + 1`) renderer -> verify live response when dragging focus `F` and stain `S`.
4. target card (with next-cycle incubator schedule cue), hints -> visual check with curves off.
5. `mg-count.js` -> visual check.
6. finale, 3-channel recovery + human playthrough logs, worklog.

## 7. validation

- L1: `solvability.js`, `recovery.js` (median `2..3` points on the slowest channel), and `human.js` (`solved` in `0.70..0.90`, `win < 0.60`).
- manual pass list:
  - +3 °C overgrows the dish in the same dish; mold fades ~3 dishes later if fixed.
  - blood agar visibly invites foreign colonies; antibiotic dose cleans them over the next dish.
  - strong focus correction looks good for one dish, then the photos and dish start to wobble.
  - a solved dish matches the target card (colour, 1–3 colonies, ~2 cm).
  - with curves hidden, the dish + notes alone are enough to tell what to change.

## 8. open questions

- colony count target: fixed "1–3" for all dishes, or a different target card per dish?
- every 3rd 2nd-adj as counting minigame, or random with p = 1/3?
