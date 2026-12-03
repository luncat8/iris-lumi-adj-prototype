// owns: Option B — causal state with damping (self-amplifying drift + a damping control).
// v grows from type2 (1.08 feedback), type1 adds an impulse, type3 damps carried deviation p.
// Nonlinear: counterfactual a/b/c-only runs + interaction remainder reconstruct current.

function makeModelB() {
	function run(ctl, base) {
		const n = base.length;
		const out = new Float64Array(n);
		let p = 0, v = 0;
		for (let j = 0; j < n; j++) {
			v = 1.08 * v + 0.5 * ctl.b[j];
			p = p + v + ctl.a[j];
			p = p * (1 - 0.08 * ctl.c[j]);
			out[j] = base[j] + p;
		}
		return out;
	}
	function only(ctl, keep) {
		const cp = cloneControls(ctl);
		if (keep !== 'a') cp.a.fill(0);
		if (keep !== 'b') cp.b.fill(0);
		if (keep !== 'c') cp.c.fill(0);
		return cp;
	}
	return {
		key: 'b',
		label: 'B · causal state & damping',
		config: CONTROL_CONFIG,
		compute(ctl, base) { return run(ctl, base); },
		decompose(ctl, base) {
			const n = base.length;
			const full = run(ctl, base);
			const aO = run(only(ctl, 'a'), base);
			const bO = run(only(ctl, 'b'), base);
			const cO = run(only(ctl, 'c'), base);
			const ca = new Float64Array(n), cb = new Float64Array(n), cc = new Float64Array(n), rem = new Float64Array(n);
			for (let j = 0; j < n; j++) {
				ca[j] = aO[j] - base[j];
				cb[j] = bO[j] - base[j];
				cc[j] = cO[j] - base[j];
				rem[j] = full[j] - base[j] - ca[j] - cb[j] - cc[j];
			}
			return {
				base: Float64Array.from(base),
				current: full,
				effects: [
					{ key: 'a', label: '1st-only (type1)', color: COL.a, values: ca },
					{ key: 'b', label: '2nd-only (type2)', color: COL.b, values: cb },
					{ key: 'c', label: '3rd-only (type3)', color: COL.c, values: cc },
					{ key: 'r', label: 'interaction remainder', color: COL.rem, values: rem }
				]
			};
		}
	};
}
if (typeof module !== 'undefined') module.exports = { makeModelB };
