# playground engine contract

Stable spec every engine adapter implements. The GUI (`gui-*.js`, `main.js`) talks
to engines only through this shape; it never reads an engine's internals.

## descriptor (static)

```
{
  id: string,
  title: string,
  verifiable: bool,        // has a formal/experimental proof of "needs all 3 types"
  diligence: string,       // one line: how the claim was (or wasn't) made
  tol: number,             // win threshold: |current - target| <= tol counts as solved
  baseModes: [string],     // base-mode select options; empty = select hidden
}
```

## per-level state (set by generate)

```
N: number                 // curve points
C: number                 // channels (v1: C = 1)
gridXs: [x]               // x indices where controls sit; slider columns
controls: [               // one row per control
  { id, type, label, min, max, step, def, avail(i) },   // i = column index into gridXs
]
session: {
  target,                 // target curve (length N)
  base,                   // base curve (length N)
  controls,               // { id: array } keyed by control id, length gridXs.length
  solution,               // the controls that generated the target
  ...native,              // engine-specific (game, level, model, ...)
}
```

## methods

```
generate(seed, baseMode) -> this
    // build session: base, target, solution, controls (at def), gridXs, controls descriptors.
    // a fresh rng derived from seed builds the subpoints mask (independent of target gen).

evaluate() -> { result, infl: { c1, c2, c3 } }
    // recompute from session.controls. result length N; infl arrays length N.

setValue(id, i, v)           // set one control at column i, snapped to its step
getValues() -> { id: array } // current control values
resetControls()              // every control to its def; recompute
showSolution()               // copy session.solution into controls; recompute

autoFit(mask) -> { solved, maxErr }
    // mask bits: 1 = 1st, 2 = 2nd, 4 = 3rd. Optimize session.controls by the allowed
    // types. solver-based for 1-e/1-b, greedy for the rest. Recompute before returning.

humanLike() -> { solved, maxErr }
    // 1-e: real left-to-right playthrough. Others: autoFit(7) stand-in.

setSubpoints(on)
    // toggle the seeded type-3 availability mask; control.avail(i) reflects it.
```

## conventions

- `avail(i)` combines the engine's natural unlock window and (for type 3) the
  subpoints mask. The grid renders a column locked when `avail(i)` is false.
- `autoFit`/`humanLike` skip columns where the relevant control is not available
  (control stays at def there).
- `lossColor` is a shared display util in `colors.js`, normalized by `tol`; engines
  do not carry it.
- Every adapter keeps a `module.exports` guard so the smoke test can load it in node.
