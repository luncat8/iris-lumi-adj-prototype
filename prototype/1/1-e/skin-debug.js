// owns: debug skin: one channel, controls are the canonical adj values
// edit for: debug controls, debug random target policy

const skinDebug = {
	id: 'debug',
	title: 'debug: canonical sliders',
	C: 1,
	controls: [
		{ id: 'a1', type: 1, label: '1st', min: -3, max: 3, step: 1 },
		{ id: 'a2', type: 2, label: '2nd', min: -1, max: 1, step: 0.05 },
		{ id: 'a3f', type: 3, label: '3rd damp', min: 0, max: 0.4, step: 0.2 },
		{ id: 'a3t', type: 3, label: '3rd trim', min: -0.3, max: 0.3, step: 0.02 },
	],

	// 1st always set in band 1, then sparse: the target looks like a played game, not noise
	randomControls(rng, x, ctrl, level) {
		const ct = skinDebug.controls;
		if (x < level.windows[2][0] || rngChance(rng, 0.2)) ctrl.a1[x] = ctrlRandom(ct[0], rng);
		if (levelOpen(level, 2, x) && rngChance(rng, 0.4)) ctrl.a2[x] = ctrlRandom(ct[1], rng);
		if (levelOpen(level, 3, x) && rngChance(rng, 0.6)) ctrl.a3f[x] = ctrlRandom(ct[2], rng);
		if (levelOpen(level, 3, x) && rngChance(rng, 0.5)) ctrl.a3t[x] = ctrlRandom(ct[3], rng);
	},

	map(ctrl, x, adj) {
		adj.a1[x] = ctrl.a1[x];
		adj.a2[x] = ctrl.a2[x];
		adj.a3f[x] = ctrl.a3f[x];
		adj.a3t[x] = ctrl.a3t[x];
	},

	finale(sum, level) {
		const numbers = `solved ${(sum.solved * 100).toFixed(0)}% of points, max error ${sum.max.toFixed(3)} (tol ${level.tol}).`;
		if (sum.solved >= 0.85 && sum.max < 4 * level.tol) return { tier: 'clean', title: 'clean match', text: numbers };
		if (sum.solved >= 0.5) return { tier: 'partial', title: 'partial match', text: numbers };
		return { tier: 'failed', title: 'curves diverged', text: numbers };
	},
};

if (typeof module !== 'undefined') module.exports = { skinDebug };
