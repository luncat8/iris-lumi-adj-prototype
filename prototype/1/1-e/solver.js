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
	if (game.skin.candidates) return solverCandidateBest(game, x, mask);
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
		const candidates = game.skin.candidates && game.skin.candidates(game, type, x);
		if (candidates) solverHumanTuples(game, x, candidates, from, to);
		else for (const ct of game.skin.controls) {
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

// Candidate groups are atomic; uncoupled range controls remain independent dimensions.
function solverGroups(game, x, mask) {
	const groups = [];
	if (x >= game.level.N) return groups;
	for (let type = 1; type <= 3; type++) {
		if (!(mask & solverTypeBit(type)) || !levelOpen(game.level, type, x)) continue;
		const candidates = game.skin.candidates(game, type, x);
		if (candidates) {
			groups.push({ type, ids: candidates.ids, tuples: candidates.tuples });
			continue;
		}
		for (const ct of game.skin.controls) {
			if (ct.type !== type) continue;
			groups.push({ range: true, ids: [ct.id], tuples: Array.from({ length: ctrlSteps(ct) }, (_, k) => [ctrlValue(ct, k)]) });
		}
	}
	return groups;
}

function solverTupleSet(game, x, group, tuple) {
	for (let j = 0; j < group.ids.length; j++) game.ctrl[group.ids[j]][x] = tuple[j];
}

function solverCandidateRollout(game, x, mask) {
	const next = x + 1, level = game.level;
	const groups = solverGroups(game, next, mask & solverTypeBit(SOLVER_ROLLOUT_TYPE));
	const saved = groups.map(group => group.ids.map(id => game.ctrl[id][next]));
	let best = Infinity;
	function visit(j) {
		if (j < groups.length) {
			for (const tuple of groups[j].tuples) {
				solverTupleSet(game, next, groups[j], tuple);
				visit(j + 1);
			}
			return;
		}
		game.skin.map(game.ctrl, next, game.adj, level);
		simRun(game.run, level, game.adj, next, next + 1);
		best = Math.min(best, solverScore(game, next, next + 1));
	}
	visit(0);
	for (let j = 0; j < groups.length; j++) solverTupleSet(game, next, groups[j], saved[j]);
	game.skin.map(game.ctrl, next, game.adj, level);
	return best;
}

function solverCandidateBest(game, x, mask) {
	const groups = solverGroups(game, x, mask), level = game.level;
	if (!groups.length) return -1;
	const list = solverCollect(game, x, mask, []), indices = groups.map(() => 0);
	const best = indices.slice(), values = groups.map(() => null);
	let bestScore = Infinity, center;
	function search(j, fine) {
		if (j < groups.length) {
			const descriptor = groups[j];
			const group = descriptor.type ? game.skin.candidates(game, descriptor.type, x) : descriptor;
			if (!group || !group.tuples.length) return;
			const last = group.tuples.length - 1;
			const stride = !descriptor.range && group.tuples.length <= 70 ? 1 : Math.max(1, Math.ceil(last / SOLVER_COARSE));
			const lo = fine ? Math.max(0, Math.min(last, center[j]) - stride + 1) : 0;
			const hi = fine ? Math.min(last, center[j] + stride - 1) : last;
			const saved = group.ids.map(id => game.ctrl[id][x]);
			for (let k = lo; k <= hi; k += fine ? 1 : stride) {
				indices[j] = k;
				solverTupleSet(game, x, group, group.tuples[k]);
				game.skin.map(game.ctrl, x, game.adj, level);
				simRun(game.run, level, game.adj, x, x + 1);
				search(j + 1, fine);
			}
			solverTupleSet(game, x, group, saved);
			return;
		}
		game.skin.map(game.ctrl, x, game.adj, level);
		simRun(game.run, level, game.adj, x, x + 1);
		const score = solverScore(game, x, x + 1) + (x + 1 < level.N ? solverCandidateRollout(game, x, mask) : 0) + solverBias(game, x, list);
		if (score < bestScore) {
			bestScore = score;
			for (let i = 0; i < best.length; i++) {
				best[i] = indices[i];
				values[i] = groups[i].ids.map(id => game.ctrl[id][x]);
			}
		}
	}
	search(0, false);
	center = best.slice();
	if (groups.some(g => g.range && g.tuples.length > SOLVER_COARSE + 1 || !g.range && g.tuples.length > 70)) search(0, true);
	if (!Number.isFinite(bestScore)) {
		game.skin.map(game.ctrl, x, game.adj, level);
		simRun(game.run, level, game.adj, x, Math.min(level.N, x + 2));
		return -1;
	}
	for (let j = 0; j < groups.length; j++) solverTupleSet(game, x, groups[j], values[j]);
	game.skin.map(game.ctrl, x, game.adj, level);
	simRun(game.run, level, game.adj, x, Math.min(level.N, x + 2));
	return bestScore;
}

function solverHumanTuples(game, x, group, from, to) {
	const level = game.level;
	if (to > level.N || !group.tuples.length) return;
	simRun(game.run, level, game.adj, x, to);
	if (solverHumanLoss(game, from, to) < HUMAN_SMALL) return;
	const current = group.ids.map(id => game.ctrl[id][x]);
	const controls = group.ids.map(id => game.skin.controls.find(ct => ct.id === id));
	const distance = tuple => tuple.reduce((sum, v, j) => sum + Math.abs(v - current[j]) / controls[j].step, 0);
	const tuples = group.tuples.slice().sort((a, b) => distance(a) - distance(b));
	let best = tuples[0], bestScore = Infinity;
	for (const tuple of tuples) {
		solverTupleSet(game, x, group, tuple);
		game.skin.map(game.ctrl, x, game.adj, level);
		simRun(game.run, level, game.adj, x, to);
		if (solverHumanLoss(game, from, to) < HUMAN_SMALL) return;
		const score = solverScore(game, from, to) + 1e-6 * distance(tuple);
		if (score < bestScore) { bestScore = score; best = tuple; }
	}
	solverTupleSet(game, x, group, best);
	game.skin.map(game.ctrl, x, game.adj, level);
	simRun(game.run, level, game.adj, x, to);
}

if (typeof module !== 'undefined') module.exports = { solverBest, solverIdeal, solverAuto, solverHuman, solverHumanPoint, solverTypeBit, SOLVER_ALL, SOLVER_MAX_CTRL, HUMAN_SMALL, HUMAN_BIG };
