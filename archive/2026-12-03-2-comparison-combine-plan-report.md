# prompt

i mostly agree with you.

make plan to assemble best-of playground in project root and be compatible with next development. i want switchable engines, mark that not all engines should be 100% verifiable, but keep them to play and compare if some will better fit to one from the games.

my vision:


1-b/index.html
very good wave-shape feel math and adjustments, best GUI. should use
subpoints - good idea, because some adjustments may be not available each point. plan to make 3rd-adj  available not each x point but random 30% points.


1-a/index.html
gui 
x=0
−1.5
color-loss numbers near sliders is good design.
also good math engine worth to pick as optional


1-e/index.html

most up to date
auto:
[1st][2nd][3rd][1+2][1+3][2+3][all][human-like]


1-c/ , 2-qwen
new engines. i dont know, they works, but is they better, good to have different types if they really big difference in approaches. also gui of 1-c/ , 2-qwen is not good. 


good color bars to show loss per point


2-claude-opus-5.5-low.html
compact buttons, clean plot color schema

# report


Agreed — and your notes sharpen the design. The key shift from my earlier "pick one" advice: you want a **switchable playground**, with 1-e as the verifiable spine and the others kept as comparable alternatives (some explicitly *not* certified, which is fine). I've written this up as a plan doc in the repo and summarized it below.

I've written the plan to `plan-playground.md` (root). Here's the gist.

## The shape of it
A single root `index.html` playground with an **engine `<select>`** that hot-swaps the active engine behind **one shared GUI**. 1-e is the verifiable spine; the others are switchable alternatives, each carrying a `verifiable` flag + a `diligence` note so we're honest that some aren't certified — exactly your "keep them to play and compare" intent.

## Common engine contract (the switchability trick)
Every prototype is wrapped by a tiny adapter exposing the same shape: `generate / evaluate / autoFit / controls{min,max,step,avail(x)} / verifiable / diligence / lossColor`. So the same chart+grid+toolbar drive all of them, and `avail(x)` is what lets 1-b keep its sparse points *and* lets subpoints cut the 3rd to 30%.

## GUI = best-of, per your notes
- **Base layout from 1-b** (wave feel, slider+chart) — you called it best GUI.
- **1-a**: color-loss numbers beside each slider + its per-point numeric readout (the `x=0 → −1.5` style label).
- **1-c**: per-point loss color bars under the curve.
- **2-claude**: compact buttons + clean palette.
- **1-e**: the full auto suite `[1st][2nd][3rd][1+2][1+3][2+3][all][human-like]`.
- A **verifiability badge** (green "certified: needs all 3" / amber "best-effort").

## Subpoints
Toggle in the toolbar: for the 3rd type, shuffle its window by level seed and keep ~30% usable, reproducible per seed. Disabled cells render locked; when on, certified engines' badge flips to "not guaranteed for current config."

## Compatibility with next dev
The playground loads 1-e's *real* `sim/solver/level` modules (not a copy) and reuses them — so skin work (gold/photo/petri/lumi) and engine improvements stay shared. The playground GUI is explicitly **not** the skin renderer; skins remain a separate layer in 1-e/. Nothing here blocks that roadmap.

## Engine roles (proposed)
| engine | role | verifiable |
|---|---|---|
| 1-e | spine, canonical, full auto+human | ✅ solver+human experiments |
| 1-b | preferred feel/math + base GUI | ✅ exhaustive DFS proof |
| 1-a | optional, strong stabilizer type-3 | partial (heuristic checks) |
| 1-c·A/B/C | three comparison engines | ❌ |
| 2-qwen | long N=40 comparison | ❌ |
| 2-claude | buttons/palette reference | ❌ |

## Decisions I'd like you to confirm before I build
1. **1-e integration**: `<script src>` the real 1-e modules (recommended — no fork) vs copy them into the playground.
2. **1-c**: expose as **3 registry entries** (·A / ·B / ·C) so they compare on equal footing — recommended.
3. **Subpoints scope**: 3rd-only for now (as you said), extendable per-type later — OK?
4. **Go**: approve and I start with step 1–3 (contract + colors + subpoints + e1e adapter + shared GUI, 1-e only first), then add the other engines one by one.

Want me to proceed on those defaults, or adjust any of them?