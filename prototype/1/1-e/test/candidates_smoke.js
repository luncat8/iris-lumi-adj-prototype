// owns: candidate solver and seeded journey-card contract checks
// edit for: coupled controls, rollout, legality and card reproducibility

const assert = require('node:assert/strict');
const { loadPage } = require('../experiments/load.js');
const g = loadPage().get;
const game = {};
const debug = g('skinDebug');
const skin = {
	id: 'coupled', C: 1,
	controls: [
		{ id: 'left', type: 1, min: 0, max: 2, step: 1, def: 1 },
		{ id: 'right', type: 1, min: 0, max: 2, step: 1, def: 1 },
	],
	candidates(game, type, x) {
		if (type !== 1) return null;
		return { ids: ['left', 'right'], tuples: x % 2 ? [[0, 2], [1, 1]] : [[1, 1], [2, 0]] };
	},
	randomControls(rng, x, ctrl) { ctrl.left[x] = x % 2 ? 0 : 2; ctrl.right[x] = 2 - ctrl.left[x]; },
	map(ctrl, x, adj) {
		assert.equal(ctrl.left[x] + ctrl.right[x], 2, `illegal tuple at ${x}`);
		adj.a1[x] = ctrl.left[x] - ctrl.right[x];
	},
};
g('levelStart')(game, skin, 1, 'flat');
g('solverAuto')(game, 7);
for (let x = 0; x < game.level.N; x++) {
	const tuples = skin.candidates(game, 1, x).tuples;
	assert(tuples.some(t => t[0] === game.ctrl.left[x] && t[1] === game.ctrl.right[x]));
}
g('solverHuman')(game);
for (let x = 0; x < game.level.N; x++) {
	const tuples = skin.candidates(game, 1, x).tuples;
	assert(tuples.some(t => t[0] === game.ctrl.left[x] && t[1] === game.ctrl.right[x]));
}
const x = 3, before = [game.ctrl.left[x], game.ctrl.right[x], game.ctrl.left[x + 1], game.ctrl.right[x + 1]];
g('solverIdeal')(game, x, 7, new Float64Array(16));
assert.deepEqual([game.ctrl.left[x], game.ctrl.right[x], game.ctrl.left[x + 1], game.ctrl.right[x + 1]], before);
const budget = {
	id: 'budget', C: 1,
	controls: [
		{ id: 'a', type: 1, min: 0, max: 1, step: 1 },
		{ id: 'b', type: 2, min: 0, max: 1, step: 1, def: 1 },
	],
	candidates(game, type, x) {
		if (type === 1) return { ids: ['a'], tuples: [[0], [1]] };
		return { ids: ['b'], tuples: game.ctrl.a[x] === 1 ? [[0]] : [[1]] };
	},
	randomControls(rng, x, ctrl) { if (x >= 4) { ctrl.a[x] = 1; ctrl.b[x] = 0; } },
	map(ctrl, x, adj) { adj.a1[x] = ctrl.a[x]; },
};
g('levelStart')(game, budget, 2, 'flat');
g('solverBest')(game, 4, 3);
assert.equal(game.ctrl.a[4], 1);
assert.equal(game.ctrl.b[4], 0, 'candidate budget must be recomputed after the first type changes');
for (const name of ['skinGold', 'skinPhoto']) {
	const journey = g(name);
	for (let seed = 1; seed <= 10; seed++) {
		g('levelStart')(game, journey, seed, 'flat');
		const values = Array.from(g('cardsValues')(game.level));
		assert.deepEqual([...values].sort((a, b) => a - b), [-3, -2, -1, 0, 1, 2, 3]);
		assert(values.slice(0, 3).every(v => v < 0) && values.slice(4).every(v => v > 0));
		const repeat = g('levelCreate')(journey, seed, 'flat');
		assert.deepEqual(Array.from(g('cardsValues')(repeat)), values);
		g('ctrlCopy')(journey, game.ctrl, game.level.solution); g('levelApplyAll')(game);
		assert(game.run.err.every(v => Math.abs(v) < 1e-9));
	}
}
assert.notDeepEqual(Array.from(g('cardsValues')(g('levelCreate')(g('skinGold'), 1, 'flat'))), Array.from(g('cardsValues')(g('levelCreate')(g('skinGold'), 2, 'flat'))));
assert.equal(debug.id, 'debug');
console.log('check=candidates_and_cards ok=1');
