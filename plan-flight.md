# Courier approach

## Experience
An orbital courier guides medicine through eight sectors to a station. The independent, offline-friendly flight simulator is linked from the gold run; the existing gold game and curve lab remain separate. Its safe and predicted cross-track trajectories are an abstract strategy model, not orbital mechanics. Alignment is 100 / (1 + (RMS error / 0.5)²), over six samples per sector. The mission succeeds at 85 average alignment over eight locked sectors.

A position pulse shifts the current path immediately with a smaller lasting offset. Drift trim changes the trend after the sector begins and creates growing oscillation. The damper reduces only incoming oscillation, not trend or the wave generated locally; it is unavailable in sector one. All three are available from sector two. The seeded safe trajectory is produced using the shared 1-b simulation with a reachable set of controls. The target settings are not displayed.

Trials are free. The current and next scores, trajectories and change since arrival update live; the forecast uses the next sector's actual settings rather than an optimized result. Locking records the current score; advancement requires a lock but permits poor results. Edits invalidate the current and downstream records. Players may revisit at most one sector behind the furthest reached, which reopens that sector and clears downstream records. Undo restores the last input; reset restores the settings on entering the sector. The average of locked sectors is visible during the run. Restart repeats the seed; new route generates another.

## Validation
Node tests cover seeded reachability, forecast causality, arrival baselines, undo/reset, record invalidation, one-sector revisit and completion. A feedback-only coordinate player over ten routes should average at least the mission target; this is a heuristic, not a proof that every route is easy. Browser smoke covers file and HTTP boot, controls, forecast, redo, completion, navigation from gold, and mobile overflow.

Manual pass: check that tool descriptions predict the movement of both trajectories; try a high current score with a poor forecast, revisit the previous sector, and re-lock; inspect completion and retry; verify keyboard controls and small-screen layout.
