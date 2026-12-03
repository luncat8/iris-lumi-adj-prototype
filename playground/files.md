# playground file map

- index.html — page shell, script load order, layout, CSS. edit for markup/style/load order.
- playground/colors.js — owns loss palette + curve colours. edit for colour scales.
- playground/subpoints.js — owns seeded type-3 availability mask. edit for keep ratio.
- playground/engines/e1e.js — owns 1-e adapter (wraps real sim/solver/level/skin-debug).
- playground/engines/e1a.js — owns 1-a adapter (ported impulse/wave/stabilizer math).
- playground/engines/e1b.js — owns 1-b adapter (wraps real model.js proof oracle).
- playground/engines/e1c.js — owns 1-c adapter (wraps models A/B/C, three entries).
- playground/engines/eqwen.js — owns 2-qwen adapter (wraps real game.js, N=40).
- playground/engines/eclaude.js — owns 2-claude adapter (ported inline sketch math).
- playground/gui-chart.js — owns canvas plot: target/current, influence lines, loss bars, hover readout.
- playground/gui-grid.js — owns slider grid: columns, rows, locked cells, value readout.
- playground/gui-toolbar.js — owns toolbar: engine/seed/base/subpoints, auto suite, badge, status.
- playground/registry.js — owns engine list + active-engine switch.
- playground/main.js — composer: $, shared state, boot/wiring. implements nothing.
- playground/experiments/load.js — loads page scripts into one node vm context.
- playground/test/smoke.js — L1 smoke over every engine's contract.
