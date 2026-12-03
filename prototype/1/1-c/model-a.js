// owns: Option A — additive causal kernels. independent, directly attributable contributions.
// K1: strong immediate + decay to a persistent 0.1 tail (10x fall in ~3 steps). K2: growing slope.
// K3: local corrective decay exp(-d/4). base + a + b + c exactly reconstruct current.

function makeModelA() {
	const K1 = d => 0.1 + 0.9 * Math.exp(-Math.log(10) * d / 3);
	const K2 = d => 0.5 * d;
	const K3 = d => Math.exp(-d / 4);

	function accumulate(ctl, base, slotA, slotB, slotC) {
		const n = base.length;
		for (let j = 0; j < n; j++) {
			let sa = 0, sb = 0, sc = 0;
			for (let i = 0; i <= j; i++) {
				const d = j - i;
				sa += ctl.a[i] * K1(d);
				sb += ctl.b[i] * K2(d);
				sc += ctl.c[i] * K3(d);
			}
			slotA[j] = sa; slotB[j] = sb; slotC[j] = sc;
		}
	}

	return {
		key: 'a',
		label: 'A · additive causal kernels',
		config: CONTROL_CONFIG,
		compute(ctl, base) {
			const n = base.length;
			const out = new Float64Array(n);
			const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n);
			accumulate(ctl, base, a, b, c);
			for (let j = 0; j < n; j++) out[j] = base[j] + a[j] + b[j] + c[j];
			return out;
		},
		decompose(ctl, base) {
			const n = base.length;
			const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n);
			accumulate(ctl, base, a, b, c);
			return {
				base: Float64Array.from(base),
				current: this.compute(ctl, base),
				effects: [
					{ key: 'a', label: '1st (type1) contribution', color: COL.a, values: a },
					{ key: 'b', label: '2nd (type2) contribution', color: COL.b, values: b },
					{ key: 'c', label: '3rd (type3) contribution', color: COL.c, values: c }
				]
			};
		}
	};
}
if (typeof module !== 'undefined') module.exports = { makeModelA };
