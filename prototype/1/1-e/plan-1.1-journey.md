# plan 1.1 — journey skins: gold hunt and photo album (examples 1, 2)

Two thin skins on plan 0.1 with one channel (`C = 1`). Their job is to prove the skin contract: both are data tables plus one renderer each, with no engine or solver changes.

## 1. shared structure

| adj | gold hunt | photo album | canonical |
|---|---|---|---|
| 1st, setup | landing site card (planet region) | companion card (guide / fellow photographer) | `a1` int −3..3 |
| 2nd, path | route preset slider "river valleys ↔ high ridges" | training program slider "street ↔ landscape" | `a2` −1..1 |
| 3rd, tools | pan type (damping) + detector sensitivity (trim) | stabilizer (damping) + exposure compensation (trim) | `a3f`, `a3t` |
| point | expedition day / dig site | photo stop | x |
| finale | theory of gold mineralogy | photo album | summary tiers |

Windows are the plan 0.1 defaults: 1st everywhere, 2nd from day 4, 3rd from day 9 (in the story, tools are bought at the town reached on day 9).

## 2. 1st: cards

- 7 cards per skin, each mapped to one `a1` value. The card→value assignment is shuffled per level seed so a player cannot memorise "Quartz Ridge = +3"; card flavour text carries only the sign ("warm, iron-red soil" = positive group, "cold, grey basalt" = negative group).
- table per skin: `{ name, flavour, signGroup }`; value = shuffled within the sign group.
- one card per point; picking the same card again is allowed.

## 3. 2nd: path slider

- one slider, 41 steps (−1..1 by 0.05), end labels from the skin table, middle "steady".
- small values: smooth progress. Large values: the indicator starts to wobble a few points later (2nd beat), which the player learns to fear.

## 4. 3rd: tools

`a3f` stays capped at `0.4` (plan 0.1 step 7) so a single stop cannot erase arbitrary upstream waves and `back-1` recovery retains its 2–3 stop horizon.

| skin | damping control (`a3f`, `0..0.4` by `0.08`) | trim control (`a3t`, `−0.3..0.3` by `0.05`) |
|---|---|---|
| gold | pan: none / coarse sieve / fine sieve / sluice / shaking table / centrifuge | detector sensitivity knob −0.3..0.3 |
| photo | stabilizer: none / hand / monopod / tripod / gimbal / slider rail | exposure compensation −0.3..0.3 (shown as −1.5..+1.5 EV) |

## 5. indicators (render)

Gold, per point: a gold pan drawn on the canvas.
- `|err| < tol`: 3–5 bright nuggets.
- `err > 0`: pyrite (fool's gold): many dull brassy cubes, count ∝ err.
- `err < 0`: empty sand, grain darkness ∝ |err|.
- shadow beat magnitude (`|z|`) shakes the water ripple: early warning before the 2nd beat shows in `err`.

Photo, per point: a procedural landscape thumbnail (sky gradient, horizon, sun, hill silhouette from a seeded shape per stop).
- `err` sign -> over/under exposure (brightness curve).
- shadow beat magnitude -> motion blur (horizontal smear width).
- `|err| < tol` -> sharp, balanced, small "keeper" star.
- the **reference postcard** for the stop is the same renderer fed with `target`: this is the partial reveal. The player compares photo and postcard, never sees numbers.

## 6. reveal and hints

Because `2nd` acts starting at `x + 1` while turn mode hides future stops, both skins give a 1-step forward cue alongside current-stop feedback (plan 0.2 observability invariant):

- gold: "geologist's rumour" — `result` trend cue for `x + 1`, sign + rough strength ("ore vein rises ahead"), plus water-ripple preview while dragging the route slider.
- photo: current-stop reference postcard (`target[x]`) plus a next-stop itinerary note ("tomorrow: bright alpine ridge" = direction of `target[x + 1] − y[x + 1]`) so the training slider has live directional feedback; `adj` sign hint unlocks after two failed stops in a row.

## 7. finale

Summary from plan 0.1 (solved fraction, band means, max err) -> tier table:

| tier | gold | photo |
|---|---|---|
| ≥ 0.85 solved, max < 4·tol | "Theory of gold mineralogy" accepted, nugget atlas page with every solved site | album with cover photo, all keepers |
| ≥ 0.5 | field notes: "promising but inconsistent" | album with gaps, blurry pages greyed |
| < 0.5 | "fool's gold expedition" | shoebox of failed prints |

Gold theory text is assembled from solved points: each solved site contributes one fact line from a table ("quartz veins at day 3", "placer deposit at day 11").

## 8. files

| file | owns | edit for |
|---|---|---|
| cards.js | seeded sign-grouped card shuffle and candidate lookup | shared card-deck helpers (plans 1.1, 1.4, 1.5) |
| skin-gold.js | gold tables, map, pan renderer, finale | gold fiction and visuals |
| skin-photo.js | photo tables, map, landscape renderer, finale | photo fiction and visuals |

No `journey.js` junk drawer.

## 9. steps

1. `cards.js` + `skin.candidates` hook in `solver.js` (plan 0.2 step 1).
2. `skin-gold.js`: tables + map + candidates + randomControls; L1 `solvability.js`, `recovery.js`, and `human.js` pass acceptance.
3. gold renderer + rumour cue + finale -> visual check.
4. `skin-photo.js`: same steps; postcard + next-stop itinerary cue -> visual check.
5. worklog, file map.

## 10. validation

- L1: `solvability.js`, `recovery.js`, and `human.js` per skin (`solved` in `0.75..0.92`, `win < 0.60`, `recovery` median `2..3`; reshuffled cards match `skin-debug` within 5%).
- manual pass list:
  - picking a positive-group card visibly enriches the pan at that day and fades over ~3 days.
  - a strong path slider looks good for 1–2 days, then the water shakes / photos blur and get worse.
  - a sieve/tripod at the next day removes the wobble.
  - photo at a solved stop looks like its postcard.
  - finale tier matches the solved fraction.

## 11. open questions

- one 1st card group per skin (planet / companion) or two (planet + outfit) mapped to the same `a1` by sum, clamped?
- photo: should exposure trim be shown in EV (familiar to photographers) or as a plain knob?
