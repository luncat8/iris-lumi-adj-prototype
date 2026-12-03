
## file map (curve-matching prototype)

- index.html — page shell, script load order, layout, minimal CSS. edit for markup/style only.
- main.js — composer: owns App state + boot/wiring only; implements nothing else. edit for load order/boot.
- rng.js — owns seeded mulberry32 RNG (reproducible targets/trials). edit for RNG only.
- models.js — owns shared params (CONTROL_CONFIG, COL, N_POINTS), A/B/C registry, seeded target generation.
- model-a.js — owns Option A: additive causal kernels (independent, attributable contributions).
- model-b.js — owns Option B: causal state & damping (self-amplifying drift + a damping control).
- model-c.js — owns Option C: coarse-to-fine range & precision (type3 = bounded point-local trim).
- view.js — owns canvas plotting, per-type effect series, per-point error coloring, legend.
- help.js — owns step-aware coordinate-descent auto-adjust (per family) + difficulty check.
- ui.js — owns toolbar buttons, per-point control panel (sliders under each x), toggles, readout.
