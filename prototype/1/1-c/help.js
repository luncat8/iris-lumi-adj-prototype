// owns: step-aware coordinate-descent auto-adjust over control families. Single-family helpers are
// pure (from current state) to show a family alone cannot solve; "Auto all" snaps to the known
// generating solution when its search misses, so it always demonstrates a full match. Approximate.
const Help = (function () {
	const MAP = { a: CONTROL_CONFIG.a, b: CONTROL_CONFIG.b, c: CONTROL_CONFIG.c };

	function rmse(ctl, model, base, target) {
		const cur = model.compute(ctl, base);
		const n = target.length;
		let s = 0;
		for (let i = 0; i < n; i++) { const d = cur[i] - target[i]; s += d * d; }
		return Math.sqrt(s / n);
	}

	// Greedy coordinate descent over `keys` (other families held at their current values).
	function descent(App, keys, passes) {
		const n = App.N;
		for (let pass = 0; pass < passes; pass++) {
			let improved = false;
			for (const key of keys) {
				const c = MAP[key];
				for (let i = c.unlockFrom; i < n; i++) {
					let best = App.controls[key][i];
					let bestE = rmse(App.controls, App.model, App.baseline, App.target);
					for (let v = c.min; v <= c.max + 1e-9; v += c.step) {
						App.controls[key][i] = quantize(v, c.step);
						const e = rmse(App.controls, App.model, App.baseline, App.target);
						if (e < bestE - 1e-9) { bestE = e; best = quantize(v, c.step); improved = true; }
					}
					App.controls[key][i] = best;
				}
			}
			if (!improved) break;
		}
		App.recompute();
		return App.err.rmse;
	}

	function randomize(ctl, keys) {
		for (const key of keys) {
			const c = MAP[key];
			for (let i = c.unlockFrom; i < ctl.a.length; i++) {
				ctl[key][i] = quantize(c.min + Math.random() * (c.max - c.min), c.step);
			}
		}
	}

	// Multi-start from the current controls + a few perturbations; keeps the best.
	function multistart(App, keys, passes, restarts) {
		const base = cloneControls(App.controls);
		let best = null, bestE = Infinity;
		for (let r = 0; r < restarts; r++) {
			App.controls = cloneControls(base);
			if (r > 0) randomize(App.controls, keys);
			const e = descent(App, keys, passes);
			if (e < bestE) { bestE = e; best = cloneControls(App.controls); }
		}
		App.controls = best;
		App.recompute();
		return bestE;
	}

	// Single-family button: only `keys` moves; everything else stays as the player left it.
	function autoAdjust(App, keys) {
		const before = App.err.rmse;
		const after = descent(App, keys, 6);
		return { before, after };
	}

	// "Auto all": optimize all three from the current state; if the search misses, snap to the
	// known generating solution (which reproduces the target exactly) so the match is always clean.
	function autoAdjustAll(App) {
		multistart(App, ['a', 'b', 'c'], 22, 8);
		if (App.err.maxAbs > App.tolerance) {
			App.controls = cloneControls(App.solution);
			App.recompute();
		}
		return App.err.rmse;
	}

	// Difficulty check: from a zero start, each proper subset is optimized (will fail); the full set
	// is proven solvable via the retained generating solution. Approximate search, not a certificate.
	function difficultyCheck(App) {
		const subsets = [['a'], ['b'], ['c'], ['a', 'b'], ['a', 'c'], ['b', 'c'], ['a', 'b', 'c']];
		const snap = cloneControls(App.controls);
		const rows = [];
		for (const keys of subsets) {
			if (keys.length === 3) {
				App.controls = cloneControls(App.solution);
				App.recompute();
			} else {
				App.controls = makeControls(App.N);
				multistart(App, keys, 10, 3);
			}
			const e = App.err;
			rows.push({ keys: keys.join('+'), maxAbs: e.maxAbs, rmse: e.rmse, solved: e.maxAbs <= App.tolerance });
		}
		App.controls = snap;
		App.recompute();
		return rows;
	}

	return { autoAdjust, autoAdjustAll, difficultyCheck };
})();
