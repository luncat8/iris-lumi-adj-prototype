# findings · pitfalls · skills (notes for LLM agents)

## findings

- Classic `<script>` top-level `const`/`let` ARE shared globals across files in the browser (global
  lexical scope), but NOT in node modules. For node tests, expose needed symbols as `global.*`
  (e.g. `global.CONTROL_CONFIG = M.CONTROL_CONFIG`) before requiring the model files.

- Grid coordinate-descent on a convex (linear) model still sticks in grid local minima; multi-start
  from *random* starts made it worse, not better (random restarts land in bad basins). For a
  guaranteed full solve, snap to a known feasible solution rather than trusting the optimizer.

- Keep single-family "can't solve" demos as pure optimizers (from current state). Only an "auto all"
  action may use the retained generating solution as a fallback, so it always shows a clean match.

- When a control at point i is unlocked only from some x, never let the optimizer or target generator
  write to locked points; locked points stay 0 and the curve there is driven by earlier controls only.

## skills

- `node --check` per file (L0) + a tiny `vm` DOM-stub harness that concatenates the scripts (to mimic
  the browser's shared global scope) catches wiring/ReferenceErrors without a real browser.

- A single deterministic seeded RNG + retained generating controls makes "Show solution" an exact
  floating-point reproduction of the target, which doubles as a solvability certificate.
