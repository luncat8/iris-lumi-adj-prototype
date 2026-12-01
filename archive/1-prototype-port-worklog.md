# worklog — 1-prototype-port

changed:
- prototype/1/{1-a,1-b,2-qwen-3.8-max}: React/Vite/TS -> plain html/js (classic scripts, no build); tsx/ts dropped, src/ split kept, per-project style.css kept minimal
- 1-b/scripts/verify.mjs: imports ../src/game/model.js directly (esbuild bundle step removed)
- README: run line; findings: 5 notes from this port

validation: node --check all files; jsdom smokes t/smoke-{1a,1b,qwen}.mjs — 25/24/26 asserts pass, no runtime errors; 1-b verify 150 seeds x 6 configs — 0 inconsistencies, linear sanity 2.9e-14

decisions: two-tier render (structure vs in-place) so drags/focus survive; no pixel-perfect css port — ~80-260 lines per project; icons inline in index.html; game files stay node-runnable with module.exports guards

pitfalls: `$` takes bare id, not "#id" — first smoke caught it (full note in findings)

next: manual pass in a real browser via preview server, then decide which prototype continues
