# findings, pitfalls, skills

- house `$ = id => document.getElementById(id)` takes a bare id: call sites with `"#id"` return null and the first `addEventListener` throws at boot. one convention, check it in the first smoke.
- top-level `const`/`let` in classic scripts are NOT window properties — external test code (jsdom) cannot read `window.state`; drive smokes through the DOM only (ids, attributes, textContent).
- jsdom `getBoundingClientRect` returns zeros: coordinate-based hit-testing must early-return on `!b.width`, and smokes should cover the non-layout paths (column clicks, keyboard) instead.
- React -> vanilla port: keep two render tiers — structure rebuilt only on window/puzzle change, texts/classes updated in place — otherwise dragging a slider breaks (the element under the pointer gets replaced).
- plain-js ports of TS projects: `module.exports` guard at file end + no definition-time cross-file reads lets the same file run in browser (script order) and node (direct require) without a bundler; 1-b verify.mjs now imports src/game/model.js directly, no esbuild step.
