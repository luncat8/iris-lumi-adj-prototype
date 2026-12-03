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

// human-like playthrough: per point, phase order 1st -> 2nd -> 3rd; each phase picks its
// own controls for the point where that type acts (2nd from x+1). A solved point is left
// as-is (not ground to zero); a failed point is retried once; a clearly wrong point is
// repaired at the previous point (back-1).
const HUMAN_SMALL = 1.0;  // loss < this = solved: move on, do not grind toward zero
const HUMAN_BIG = 2.0;   // loss >= this after the retry: go back one point

function solverHumanPass(game, x) {
	for (let type = 1; type <= 3; type++) {
		if (levelOpen(game.level, type, x)) solverHumanPick(game, x, type);
	}
}

function solverHumanPoint(game, x) {
	solverHumanPass(game, x);
	if (levelPointLoss(game, x) < HUMAN_SMALL) return;
	solverHumanPass(game, x);  // retry: coordinate descent from the now-set state
	const loss = levelPointLoss(game, x);
	if (loss >= HUMAN_BIG && x > 0) {
		solverHumanPass(game, x - 1);  // back-1: the player returns to the previous point
		levelApply(game, x - 1);
	}
}

function solverHuman(game) {
	ctrlReset(game.skin, game.ctrl);
	levelApplyAll(game);
	for (let x = 0; x < game.level.N; x++) solverHumanPoint(game, x);
	levelApplyAll(game);
}

// pick one type's controls at x for the point where that type's effect first shows:
// 1st/3rd act at x, 2nd acts from x+1. coarse-to-fine over the type's grid, short-sighted score.
function solverHumanPick(game, x, type) {
	const list = solverCollect(game, x, solverTypeBit(type), solverScratch.list);
	if (list.length === 0) return;
	const s = solverScratch, level = game.level;
	const focus = type === 2 ? x + 1 : x;
	if (focus >= level.N) return;
	s.score = Infinity;
	solverCoarse(s, list);
	solverHumanSearch(game, x, list, focus);
	solverFine(s, list);
	solverHumanSearch(game, x, list, focus);
	solverSet(game, x, list, s.best);
	game.skin.map(game.ctrl, x, game.adj, level);
	simRun(game.run, level, game.adj, x, Math.min(level.N, focus + 1));
}

function solverHumanSearch(game, x, list, focus) {
	const s = solverScratch, level = game.level;
	s.idx.set(s.lo);
	do {
		solverSet(game, x, list, s.idx);
		game.skin.map(game.ctrl, x, game.adj, level);
		simRun(game.run, level, game.adj, x, focus + 1);
		const score = solverScore(game, focus, focus + 1) + solverBias(game, x, list);
		if (score < s.score) {
			s.score = score;
			s.best.set(s.idx);
		}
	} while (solverNext(s, list.length));
}

if (typeof module !== 'undefined') module.exports = { solverBest, solverIdeal, solverAuto, solverHuman, solverTypeBit, SOLVER_ALL, SOLVER_MAX_CTRL, HUMAN_SMALL, HUMAN_BIG };
