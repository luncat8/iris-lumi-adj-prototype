# prompt

compare prototypes. what worth to pick to make bast of or better few optional engines to play with. because we have no clear vision of future gameplay and what approach is good, so need to keep most interesting and perspective to continue develop them and implement game examples as draft suggests.

prototype/1/1-a
prototype/1/1-b
prototype/1/1-c
prototype/1/1-e
prototype/1/2-qwen-3.8-max
prototype/1/2-claude-opus-5.5-low.html


draft.txt
draft-possible-gameplay.txt

# report

## TL;DR — what to keep

- **Continue building on `1-e`.** It's the only one architected for "we don't know the gameplay yet": a fixed engine + a **skin layer** where every example is just a data table + a renderer. Its tests **pass** and its solvability/human experiments **meet the draft's acceptance criteria**, and it already contains ready plans (1.1, 1.3, 1.4, 1.5) that map 1:1 onto your `draft-possible-gameplay.txt` examples 1–5.
- **Keep 2–3 as optional play/verify engines** to experiment with, since the vision is open:
  - `2-qwen` — the most polished, instantly-playable standalone app (best for *feeling* the mechanic + UI ideas).
  - `1-b` — the rigorous **proof oracle** (exhaustive DFS certifies a level is impossible with fewer slider types).
  - `1-a` — a clean alt engine with a more intuitive "stabilizer" type-3 (fallback if damping feels unfun).
- **`1-c`**: keep its plan doc as reference; it's a 3-engine A/B/C harness whose job (picking an engine shape) 1-e already settles. **`2-claude-low`**: single-file sketch, drop it.

## What each prototype actually is

| | engine model (1st / 2nd / 3rd) | status | evidence |
|---|---|---|---|
| **1-a** | impulse (×10 decay) / wave + growing sinusoid / **stabilizer that fixes accumulated shift** | Playable, polished UI (strips, delta colors, anim) | auto-fit checks only-1 / 1+2 / 1+3; no formal proof; no tests |
| **1-b** | impulse / slope + **self-growing wave** / **filter** | Rigorous test instrument | **Exhaustive proof**: only-1 & 1+2 *proven impossible* 20/20; all-3 solvable 20/20, 0 inconsistencies |
| **1-c** | 3 swappable engines: A additive / B damping state / C precision | Comparison harness (pick one) | plan recommends A; not a finished game |
| **1-e** ⭐ | impulse / **self-amplifying beat** / **absorption + trim** (draft-faithful) | Multichannel engine + **skin contract** + solver + minigame + hints + turn flow | sim_smoke **passes**; solvability `all=0.94`, singles ≤0.37, pairs ≤0.72; human 0.88 |
| **2-qwen** | impulse / slope+growing beats / damping+smoothing | Polished standalone app (N=40, windowed, SVG) | auto-fit per subset + self-check table; heuristic filter, no formal proof |
| **2-claude-low** | impulse / self-exciting oscillator / damping | Single-file sketch | throwaway |

## Why `1-e` is the one to develop

1. **It fits the "no clear gameplay" situation by design.** Every example (gold hunt, photo, lab, petri, lumi) is a *skin* — tables + a renderer — over one hidden engine. You can try any example without rewriting the math, and the engine stays proven.
2. **It's the only verified one.** I ran the experiments:
   - `test/sim_smoke.js` → decomposition exact (1e-16), future-only, snapshot re-sim, auto-solves, seed-reproducible. **0 fails.**
   - `experiments/solvability.js` → `all solved=0.94`, every single type ≤0.37, every pair ≤0.72 → satisfies the draft's *"can't be solved by one or two types"* gate.
   - `experiments/human.js` → human-like playthrough `solved=0.88` → the draft's *"human-like solver to test gameplay"* requirement, met.
3. **It already plans exactly the examples you asked for.** `plan-1.1` (gold/photo = your ex.1–2), `plan-1.3` (lab/DNA = ex.3), `plan-1.4` (petri = ex.4, marked "closest to real gameplay"), `plan-1.5` (lumi breeding = the "example 5 that generalizes" you requested). The immediate next work *is* "implement game examples as draft suggests."

**Caveat:** only the `debug` skin is built; the gameplay skins are planned but not coded. That's the natural next step — 1-e gives you the foundation, you add the skins.

## The one real open question (engine shape)

Your draft leaves type-3 ambiguous: a **true filter/damping** (1-e, 2-qwen, 1-c-B — "only the smoothed line goes to the future") vs a **local corrective trim** (1-a, 1-c-A/C). 1-e and 2-qwen converge on the draft's own words ("self-oscillations damped by 3rd", "standing waves"), so I recommend **committing to that model** — but keep **1-a** around: if playtesting shows the beat/damping is unfun, its "stabilizer" interpretation is a clean swap.

## Suggested path

1. **Spine = `1-e`.** Build example skins in order of risk: start with **gold/photo (plan 1.1)** — thinnest skins (1 channel), proves the skin contract end-to-end — then **petri (plan 1.4)**, the closest-to-real example.
2. **Use `1-b` as the level verifier** if you ever want *certified* "impossible with fewer types" puzzles rather than 1-e's solver-based check.
3. **Use `2-qwen` as a play-sandbox** for UI/feel experiments you don't want to risk in the engine repo.

Want me to start implementing the first skin on `1-e` (I'd begin with plan 1.1 gold/photo to validate the skin contract), or would you rather I first write this comparison up as a doc in the repo and confirm the engine-shape choice?