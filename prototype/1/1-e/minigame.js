// owns: minigame host: registry, ideal values from the solver, residual curve, applying the result
// edit for: residual curve, minigame contract

// performance p -> share of the current error left: p=0.8 leaves 12% ("12% from ideal")
const MG_RESIDUAL = [[0, 1], [0.5, 0.5], [0.8, 0.12], [0.9, 0.05], [1, 0]];
const MG_DEFAULT = 'stop';

const mgHost = { list: {}, active: null, ideal: null };

function minigameRegister(mg) {
	mgHost.list[mg.id] = mg;
}

function minigameResidual(p) {
	for (let i = 1; i < MG_RESIDUAL.length; i++) {
		const a = MG_RESIDUAL[i - 1], b = MG_RESIDUAL[i];
		if (p <= b[0]) return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]);
	}
	return 0;
}

function minigameFor(game, type) {
	for (const ct of game.skin.controls) {
		if (ct.type === type && ct.mg) return mgHost.list[ct.mg];
	}
	return mgHost.list[MG_DEFAULT];
}

function minigamePlay(game, x, type, onDone) {
	if (!mgHost.ideal) mgHost.ideal = new Float64Array(SOLVER_MAX_CTRL);
	solverIdeal(game, x, solverTypeBit(type), mgHost.ideal);
	const mg = minigameFor(game, type);
	mgHost.active = mg;
	mg.open(overlayOpen(mg.title), {
		x, type,
		difficulty: x / Math.max(1, game.level.N - 1),
		done: p => minigameDone(game, x, type, p, onDone),
	});
}

// result = ideal + (current - ideal) * residual(p), snapped to the control grid
function minigameDone(game, x, type, p, onDone) {
	const controls = game.skin.controls, r = minigameResidual(p);
	mgHost.active.close();
	overlayClose();
	for (let j = 0; j < controls.length; j++) {
		const ct = controls[j];
		if (ct.type !== type || !levelOpen(game.level, type, x)) continue;
		const cur = game.ctrl[ct.id][x];
		game.ctrl[ct.id][x] = ctrlSnap(ct, mgHost.ideal[j] + (cur - mgHost.ideal[j]) * r);
	}
	const candidates = game.skin.candidates && game.skin.candidates(game, type, x);
	if (candidates && candidates.tuples.length) {
		let best = candidates.tuples[0], bestDistance = Infinity;
		for (const tuple of candidates.tuples) {
			let distance = 0;
			for (let j = 0; j < candidates.ids.length; j++) distance += Math.abs(tuple[j] - game.ctrl[candidates.ids[j]][x]);
			if (distance < bestDistance) { bestDistance = distance; best = tuple; }
		}
		for (let j = 0; j < candidates.ids.length; j++) game.ctrl[candidates.ids[j]][x] = best[j];
	}
	levelApply(game, x);
	onDone(p, r);
}

if (typeof module !== 'undefined') module.exports = { minigameRegister, minigamePlay, minigameResidual };
