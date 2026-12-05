// owns: seeded sign-grouped card assignments and legal card candidates
// edit for: card shuffling and value lookup

function cardsValues(level) {
	if (level.cardValues) return level.cardValues;
	const rng = rngCreate(level.seed ^ 0x43415244);
	const values = [-3, -2, -1, 0, 1, 2, 3];
	for (const start of [0, 4]) {
		for (let i = start + 2; i > start; i--) {
			const j = start + Math.floor(rngNext(rng) * (i - start + 1));
			[values[i], values[j]] = [values[j], values[i]];
		}
	}
	level.cardValues = values;
	return values;
}

function cardsValue(level, card) {
	return cardsValues(level)[card + 3];
}

function cardsIndex(level, value) {
	return cardsValues(level).indexOf(value) - 3;
}

function cardsCandidates() {
	return { ids: ['a1'], tuples: [[-3], [-2], [-1], [0], [1], [2], [3]] };
}


function cardsRandomControls(rng, x, ctrl, level, controls) {
	if (x < level.windows[2][0] || rngChance(rng, 0.2)) ctrl.a1[x] = cardsIndex(level, Math.floor(rngNext(rng) * 7) - 3);
	if (levelOpen(level, 2, x) && rngChance(rng, 0.4)) ctrl.a2[x] = ctrlRandom(controls[1], rng);
	if (levelOpen(level, 3, x) && rngChance(rng, 0.6)) ctrl.a3f[x] = ctrlRandom(controls[2], rng);
	if (levelOpen(level, 3, x) && rngChance(rng, 0.5)) ctrl.a3t[x] = ctrlRandom(controls[3], rng);
}

function cardsMap(ctrl, x, adj, level) {
	adj.a1[x] = cardsValue(level, ctrl.a1[x]);
	adj.a2[x] = ctrl.a2[x]; adj.a3f[x] = ctrl.a3f[x]; adj.a3t[x] = ctrl.a3t[x];
}

if (typeof module !== 'undefined') module.exports = { cardsValues, cardsValue, cardsIndex, cardsCandidates, cardsRandomControls, cardsMap };
