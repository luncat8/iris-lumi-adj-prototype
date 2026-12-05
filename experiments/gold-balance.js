// owns: engine and recovery-sensitivity comparisons for gold gameplay
// edit for: balance probes, engine candidates and fixed-seed evidence
const { playgroundTestLoad } = require('../playground/test/load.js');
const { engines, goldEngine } = playgroundTestLoad();
engines.gold = { ...goldEngine, capabilities: { pointCounts: [8] } };
const seeds = [20261205, 12345, 42, 731];
function recovery(s, scale) {
	let total = 0;
	for (let k = 0; k < s.points.length; k++) {
		let sum = 0;
		const start = s.points[k], end = s.points[k + 1] || s.N;
		for (let n = start; n < end; n++) sum += (s.result[n] - s.target[n]) ** 2;
		total += 1 / (1 + sum / (end - start) / scale ** 2);
	}
	return 100 * total / s.points.length;
}
(async () => {
	for (const id of ['1-b', '1-a', '1-cB', 'qwen', 'gold']) for (const mask of [1, 3, 7]) {
		const totals = [0, 0, 0, 0];
		for (const seed of seeds) {
			const engine = engines[id];
			const points = engine.capabilities.pointCounts[0];
			const s = engine.create(seed, { points, stage: 3, task: 'curve', subpoints: false });
			await engine.fit(s, mask, 'auto'); engine.evaluate(s);
			[1.8, .8, .5, .3].forEach((scale, i) => totals[i] += recovery(s, scale) / seeds.length);
		}
		console.log(`engine=${id} mask=${mask} seeds=${seeds.length} recovery_1p8_pct=${totals[0].toFixed(1)} recovery_0p8_pct=${totals[1].toFixed(1)} recovery_0p5_pct=${totals[2].toFixed(1)} recovery_0p3_pct=${totals[3].toFixed(1)}`);
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
