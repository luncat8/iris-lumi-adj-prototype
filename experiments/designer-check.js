// owns: fixed-story designer tuning measurement
// edit for: baseline scene sequence and machine-readable tuning evidence
const model = require('../playground/designer-model.js')();
const points = Array.from({ length: 12 }, (_, k) => k * 6);
const dress = [0, 1, 1, 2, -1, 0, 1, 2, -2, 1, 0, 1];
const draft = model.capture({ engine: '1-b', seed: 42, task: 'curve', points,
	controls: points.flatMap((x, k) => [0, 1, 2].map(type => ({ x, type,
		enabled: type !== 2 || [2, 5, 8].includes(k), value: type === 0 ? dress[k] : 0 }))) });
(async () => {
	const result = await model.tune(draft);
	console.log(JSON.stringify({ preset: 'fixed-story', met: result.met, evaluations: result.evaluations,
		difficultyProxy: result.analysis.difficulty, solvable: result.analysis.solvable,
		storyPreserved: JSON.stringify(draft.preset.a) === JSON.stringify(result.design.preset.a),
		placementsPreserved: JSON.stringify(draft.preset.mg.map(m => m.open)) === JSON.stringify(result.design.preset.mg.map(m => m.open)),
		subsetsCertified: [result.analysis.proof1, result.analysis.proof12].every(p => p.complete && !p.found),
		changes: result.changes }));
})().catch(error => { console.error(error); process.exitCode = 1; });
