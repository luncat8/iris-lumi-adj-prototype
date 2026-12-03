// owns: level creation (params, unlock windows, base, target), control buffers, applying controls to the run, loss summary
// edit for: unlock windows, base shape, target generation, summary bands

const LEVEL_N = 24;
const LEVEL_TOL = 0.05;
const LEVEL_UNLOCK2 = 4, LEVEL_UNLOCK3 = 9;

function levelCreate(skin, seed, baseMode) {
	const N = skin.N || LEVEL_N, C = skin.C;
	const rng = rngCreate(seed);
	const level = {
		seed, baseMode, N, C, tol: LEVEL_TOL,
		params: simParams(),
		windows: [null, [0, N], [LEVEL_UNLOCK2, N], [LEVEL_UNLOCK3, N]],
		base: new Float64Array(N * C),
		target: new Float64Array(N * C),
		solution: ctrlCreate(skin, N),
	};
	Object.assign(level.params, skin.params);
	simParamsUpdate(level.params);
	if (baseMode === 'walk') levelWalk(level, rng);
	levelTarget(level, skin, rng);
	return level;
}

function levelWalk(level, rng) {
	for (let c = 0; c < level.C; c++) {
		let v = 0;
		for (let x = 0; x < level.N; x++) {
			v += rngRange(rng, -0.5, 0.5);
			level.base[c * level.N + x] = v;
		}
	}
}

// target = simulate(random controls): reachable with exactly the controls the skin offers
function levelTarget(level, skin, rng) {
	const N = level.N, adj = adjCreate(N, level.C), run = simCreate(N, level.C);
	for (let x = 0; x < N; x++) {
		skin.randomControls(rng, x, level.solution, level);
		skin.map(level.solution, x, adj, level);
	}
	simRun(run, level, adj, 0, N);
	level.target.set(run.y);
}

function levelOpen(level, type, x) {
	const w = level.windows[type];
	return x >= w[0] && x < w[1];
}

function levelBand(level, x) {
	if (x < level.windows[2][0]) return 0;
	if (x < level.windows[3][0]) return 1;
	return 2;
}

function ctrlCreate(skin, N) {
	const ctrl = {};
	for (const ct of skin.controls) ctrl[ct.id] = new Float32Array(N).fill(ct.def || 0);
	return ctrl;
}

function ctrlReset(skin, ctrl) {
	for (const ct of skin.controls) ctrl[ct.id].fill(ct.def || 0);
}

function ctrlCopy(skin, dst, src) {
	for (const ct of skin.controls) dst[ct.id].set(src[ct.id]);
}

function ctrlSteps(ct) {
	return Math.round((ct.max - ct.min) / ct.step) + 1;
}

function ctrlValue(ct, k) {
	return Math.round((ct.min + k * ct.step) * 1e6) / 1e6;
}

function ctrlSnap(ct, v) {
	const k = Math.round((v - ct.min) / ct.step);
	return ctrlValue(ct, Math.max(0, Math.min(ctrlSteps(ct) - 1, k)));
}

function ctrlRandom(ct, rng) {
	return ctrlValue(ct, Math.floor(rngNext(rng) * ctrlSteps(ct)));
}

function levelStart(game, skin, seed, baseMode) {
	const level = levelCreate(skin, seed, baseMode);
	game.skin = skin;
	game.level = level;
	game.ctrl = ctrlCreate(skin, level.N);
	game.adj = adjCreate(level.N, level.C);
	game.run = simCreate(level.N, level.C);
	levelApplyAll(game);
}

function levelApply(game, x) {
	game.skin.map(game.ctrl, x, game.adj, game.level);
	simRun(game.run, game.level, game.adj, x, game.level.N);
}

function levelApplyAll(game) {
	for (let x = 0; x < game.level.N; x++) game.skin.map(game.ctrl, x, game.adj, game.level);
	simRun(game.run, game.level, game.adj, 0, game.level.N);
}

function levelPointLoss(game, x) {
	const level = game.level, err = game.run.err;
	let m = 0;
	for (let c = 0; c < level.C; c++) m = Math.max(m, Math.abs(err[c * level.N + x]));
	return m / level.tol;
}

function levelSummaryCreate() {
	return { solved: 0, band: new Float64Array(3), count: new Int32Array(3), max: 0, points: 0 };
}

// over points 0..to-1 (turn mode summarises only what the player has seen); band = mean |err| of that band
function levelSummary(game, out, to) {
	const level = game.level, N = level.N, err = game.run.err;
	let solved = 0, max = 0;
	out.band.fill(0);
	out.count.fill(0);
	for (let x = 0; x < to; x++) {
		const l = levelPointLoss(game, x), b = levelBand(level, x);
		if (l < 1) solved++;
		max = Math.max(max, l * level.tol);
		out.count[b] += level.C;
		for (let c = 0; c < level.C; c++) out.band[b] += Math.abs(err[c * N + x]);
	}
	for (let b = 0; b < 3; b++) out.band[b] /= Math.max(1, out.count[b]);
	out.solved = solved / Math.max(1, to);
	out.max = max;
	out.points = to;
	return out;
}

if (typeof module !== 'undefined') module.exports = { levelCreate, levelStart, levelApply, levelApplyAll, levelOpen, levelSummary, ctrlSnap };
