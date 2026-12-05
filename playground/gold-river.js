// owns: gold-specific 1-b river generation
// edit for: meaningful flow/baffle targets, seeded river variation

function goldRiverEngine() {
	function create(seed, options) {
		const s = playground1b.create(seed, options);
		const random = mulberry32((seed ^ 0x67b39a21) >>> 0);
		const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
		let slope = 0;
		for (let k = 0; k < s.points.length; k++) {
			const gate = s.controls[k * 3], flow = s.controls[k * 3 + 1], baffles = s.controls[k * 3 + 2];
			gate.solution = integer(-6, 6);
			// Alternating flow keeps the trend bounded while every station introduces a real wave.
			flow.solution = integer(4, 7) * (slope > 0 ? -1 : slope < 0 ? 1 : random() < .5 ? -1 : 1);
			slope += flow.solution;
			baffles.solution = k === 0 ? 0 : integer(5, 9);
			gate.value = gate.solution; flow.value = flow.solution; baffles.value = baffles.solution;
		}
		playground1b.evaluate(s);
		s.target.set(s.result);
		for (let n = 0; n < s.N; n++) s.native.goal[n] = s.target[n] - s.base[n];
		s.evidence = { kind: 'witness', title: 'Reachable gold river', detail: 'A seeded 1-b witness defines the river. Subset recovery is measured in balance tests, not certified impossible.' };
		for (const control of s.controls) control.value = 0;
		playground1b.evaluate(s);
		return s;
	}
	return { create, evaluate: playground1b.evaluate, fit: playground1b.fit };
}
