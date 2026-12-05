// owns: local greedy optimizer over skin controls, auto-solve by adj type mask, human-like playthrough
// edit for: search space, scoring, lookahead

// score = |err x| + best |err x+1| reachable by the next point's 1st alone (rollout).
// plain lookahead ignores that the next 1st still adds its onset and misplays band 1 (findings)
const SOLVER_ROLLOUT_TYPE = 1;
const SOLVER_MAX_CTRL = 16;
const SOLVER_ALL = 7;
// coarse pass sees ~7 values per control, fine pass refines around the coarse best: ~25x fewer probes than full grid
const SOLVER_COARSE = 6;

const solverScratch = {
	list: [],
	next: [],
	idx2: new Int32Array(SOLVER_MAX_CTRL),
	saved2: new Float64Array(SOLVER_MAX_CTRL),
	idx: new Int32Array(SOLVER_MAX_CTRL),
	best: new Int32Array(SOLVER_MAX_CTRL),
	lo: new Int32Array(SOLVER_MAX_CTRL),
	hi: new Int32Array(SOLVER_MAX_CTRL),
	stride: new Int32Array(SOLVER_MAX_CTRL),
	saved: new Float64Array(SOLVER_MAX_CTRL),
	score: 0,
};

function solverTypeBit(type) {
	return 1 << (type - 1);
}

function solverCollect(game, x, mask, list) {
	list.length = 0;
	for (const ct of game.skin.controls) {
		if (!(mask & solverTypeBit(ct.type))) continue;
		if (!levelOpen(game.level, ct.type, x)) continue;
		list.push(ct);
	}
	return list;
}

function solverScore(game, x, to) {
	const level = game.level, err = game.run.err, N = level.N;
	let e = 0;
	for (let c = 0; c < level.C; c++) {
		for (let k = x; k < to; k++) e += Math.abs(err[c * N + k]);
	}
	return e;
}

// tiny bias toward default values so ties (e.g. damping with nothing to damp) stay at rest
function solverBias(game, x, list) {
	let b = 0;
	for (const ct of list) b += Math.abs(game.ctrl[ct.id][x] - (ct.def || 0)) / (ct.max - ct.min);
	return b * 1e-7;
}

function solverSet(game, x, list, idx) {
	for (let j = 0; j < list.length; j++) game.ctrl[list[j].id][x] = ctrlValue(list[j], idx[j]);
}

function solverNext(s, n) {
	for (let j = 0; j < n; j++) {
		s.idx[j] += s.stride[j];
		if (s.idx[j] <= s.hi[j]) return true;
		s.idx[j] = s.lo[j];
	}
	return false;
}

function solverCoarse(s, list) {
	for (let j = 0; j < list.length; j++) {
		const last = ctrlSteps(list[j]) - 1;
		s.stride[j] = Math.max(1, Math.ceil(last / SOLVER_COARSE));
		s.lo[j] = 0;
		s.hi[j] = last;
	}
}

function solverFine(s, list) {
	for (let j = 0; j < list.length; j++) {
		const r = s.stride[j] - 1, last = ctrlSteps(list[j]) - 1;
		s.lo[j] = Math.max(0, s.best[j] - r);
		s.hi[j] = Math.min(last, s.best[j] + r);
		s.stride[j] = 1;
	}
}

function solverNextFull(s, list) {
	for (let j = 0; j < list.length; j++) {
		if (++s.idx2[j] < ctrlSteps(list[j])) return true;
		s.idx2[j] = 0;
	}
	return false;
}

// expects run valid up to x+1; leaves the next point's controls as they were
function solverRollout(game, x) {
	const s = solverScratch, next = s.next, level = game.level, x1 = x + 1;
	simRun(game.run, level, game.adj, x1, x1 + 1);
	let best = solverScore(game, x1, x1 + 1);
	if (next.length === 0) return best;
	for (let j = 0; j < next.length; j++) s.saved2[j] = game.ctrl[next[j].id][x1];
	s.idx2.fill(0);
	do {
		solverSet(game, x1, next, s.idx2);
		game.skin.map(game.ctrl, x1, game.adj, level);
		simRun(game.run, level, game.adj, x1, x1 + 1);
		best = Math.min(best, solverScore(game, x1, x1 + 1));
	} while (solverNextFull(s, next));
	for (let j = 0; j < next.length; j++) game.ctrl[next[j].id][x1] = s.saved2[j];
	game.skin.map(game.ctrl, x1, game.adj, level);
	return best;
}

function solverSearch(game, x, list) {
	const s = solverScratch, level = game.level, last = x + 1 >= level.N;
	s.idx.set(s.lo);
	do {
		solverSet(game, x, list, s.idx);
		game.skin.map(game.ctrl, x, game.adj, level);
		simRun(game.run, level, game.adj, x, x + 1);
		const score = solverScore(game, x, x + 1) + (last ? 0 : solverRollout(game, x)) + solverBias(game, x, list);
		if (score < s.score) {
			s.score = score;
			s.best.set(s.idx);
		}
	} while (solverNext(s, list.length));
}

// expects game.run valid up to x (snapshot at x); leaves the best controls at x and run valid up to x+1
function solverBest(game, x, mask) {
	const s = solverScratch, list = solverCollect(game, x, mask, s.list);
	if (list.length === 0) return -1;
	const level = game.level;
	solverCollect(game, x + 1, mask & solverTypeBit(SOLVER_ROLLOUT_TYPE), s.next);
	s.score = Infinity;
	solverCoarse(s, list);
	solverSearch(game, x, list);
	solverFine(s, list);
	solverSearch(game, x, list);
	solverSet(game, x, list, s.best);
	game.skin.map(game.ctrl, x, game.adj, level);
	simRun(game.run, level, game.adj, x, Math.min(level.N, x + 2));
	return s.score;
}

// ideal values at x for every skin control (index = skin.controls order) without changing the game
function solverIdeal(game, x, mask, out) {
	const controls = game.skin.controls, saved = solverScratch.saved;
	for (let j = 0; j < controls.length; j++) saved[j] = game.ctrl[controls[j].id][x];
	solverBest(game, x, mask);
	for (let j = 0; j < controls.length; j++) {
		out[j] = game.ctrl[controls[j].id][x];
		game.ctrl[controls[j].id][x] = saved[j];
	}
	levelApply(game, x);
	return out;
}

function solverAuto(game, mask) {
	ctrlReset(game.skin, game.ctrl);
	levelApplyAll(game);
	for (let x = 0; x < game.level.N; x++) solverBest(game, x, mask);
	levelApplyAll(game);
}

// human-like playthrough: per point, phase order 1st -> 2nd -> 3rd, one control at a time
// dragged outward from its current value. Stops as soon as watched loss < HUMAN_SMALL
// instead of grinding to zero; retries once if unsolved; steps back 1 point on >= HUMAN_BIG.
const HUMAN_SMALL = 1.0;
const HUMAN_BIG = 2.0;

function solverHumanLoss(game, from, to) {
	let m = 0;
	for (let k = from; k < to; k++) m = Math.max(m, levelPointLoss(game, k));
	return m;
}

function solverHumanCtrl(game, x, ct, from, to) {
	const level = game.level;
	if (to > level.N) return;
	simRun(game.run, level, game.adj, x, to);
	if (solverHumanLoss(game, from, to) < HUMAN_SMALL) return;
	const steps = ctrlSteps(ct);
	const k0 = Math.max(0, Math.min(steps - 1, Math.round((game.ctrl[ct.id][x] - ct.min) / ct.step)));
	let bestK = k0, bestScore = Infinity;
	for (let d = 0; d < steps; d++) {
		for (let sign = 1; sign >= -1; sign -= 2) {
			if (d === 0 && sign < 0) continue;
			const k = k0 + sign * d;
			if (k < 0 || k >= steps) continue;
			game.ctrl[ct.id][x] = ctrlValue(ct, k);
			game.skin.map(game.ctrl, x, game.adj, level);
			simRun(game.run, level, game.adj, x, to);
			if (solverHumanLoss(game, from, to) < HUMAN_SMALL) return;
			const score = solverScore(game, from, to) + 1e-6 * d;
			if (score < bestScore) { bestScore = score; bestK = k; }
		}
	}
	game.ctrl[ct.id][x] = ctrlValue(ct, bestK);
	game.skin.map(game.ctrl, x, game.adj, level);
	simRun(game.run, level, game.adj, x, to);
}

function solverHumanPass(game, x, mask, toOverride) {
	const level = game.level;
	for (let type = 1; type <= 3; type++) {
		if (!(mask & solverTypeBit(type)) || !levelOpen(level, type, x)) continue;
		const from = toOverride ? x : (type === 2 ? x + 1 : x);
		const to = toOverride || (from + 1);
		if (from >= level.N) continue;
		for (const ct of game.skin.controls) {
			if (ct.type === type) solverHumanCtrl(game, x, ct, from, to);
		}
	}
}

function solverHumanPoint(game, x, mask = SOLVER_ALL) {
	solverHumanPass(game, x, mask, 0);
	if (levelPointLoss(game, x) < HUMAN_SMALL) return;
	solverHumanPass(game, x, mask, 0);
	if (levelPointLoss(game, x) >= HUMAN_BIG && x > 0) {
		solverHumanPass(game, x - 1, mask, x + 1);
		levelApply(game, x - 1);
		solverHumanPass(game, x, mask, 0);
	}
}

function solverHuman(game, mask = SOLVER_ALL) {
	ctrlReset(game.skin, game.ctrl);
	levelApplyAll(game);
	for (let x = 0; x < game.level.N; x++) solverHumanPoint(game, x, mask);
	levelApplyAll(game);
}

if (typeof module !== 'undefined') module.exports = { solverBest, solverIdeal, solverAuto, solverHuman, solverHumanPoint, solverTypeBit, SOLVER_ALL, SOLVER_MAX_CTRL, HUMAN_SMALL, HUMAN_BIG };
