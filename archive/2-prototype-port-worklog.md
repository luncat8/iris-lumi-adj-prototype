# worklog — 2-prototype-port

changed:
- prototype/1/{2-a,2-b}: Vite/React/TS/Tailwind -> plain html/js (classic scripts, no build); tsx/ts, tsconfig, vite.config, package*.json dropped; src/ split kept, per-project style.css (250 / 405 lines — markup uses semantic classes, no pixel-perfect tailwind port)
- 2-a: main.js wiring + app.js actions/frame loop; engine/{noise,world,renderer}; ui/{ui,compass,panel} — panel built on open and on structure change, selection/values update in place
- 2-b: main.js wiring + app.js actions/frame loop; texture/scene/resonanceText/icons/controls/textureEditor — layer cards rebuilt on scene/expand, numbers/dots/arrows/thumbs updated on the 90ms ui tick
- findings: +2 notes (classic-script const collisions; jsdom canvas stub); README run line unchanged and still true

validation: node --check all files; t/verify-port.mjs 10/10 (spectral stats, step wrap/lock, solve sweep, rng determinism, layerMatch/sceneSignal/statusFor); t/smoke-2a.mjs 15/15 and t/smoke-2b.mjs 21/21 asserts, 0 page errors

decisions: widgets own their readout so slider input never rebuilds DOM; solve mutates layers in place instead of React copies; sceneSignal writes into a caller-owned out object and renderer uniforms are written straight into preallocated typed arrays (no per-frame allocs); glow gradient cached per scene+viewport; editor modal is static markup in index.html

pitfalls: duplicate top-level `clamp01` in noise.js/world.js was a fatal classic-script collision, caught by the node check before any browser

next: manual browser pass via preview server (webgl path is untested by smokes), then decide which prototype continues
