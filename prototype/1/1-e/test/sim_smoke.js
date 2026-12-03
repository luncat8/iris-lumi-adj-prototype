// owns: engine and solver smoke checks (L1)
// edit for: engine invariants

const { loadPage } = require('../experiments/load.js');
const page = loadPage();
const g = page.get;
const game = { skin: null, level: null, ctrl: null, adj: null, run: null };
let fails = 0;

function check(name, ok, detail) {
	console.log(`check=${name} ok=${ok ? 1 : 0}${detail ? ' ' + detail : ''}`);
	if (!ok) fails++;
}

function maxDiff(a, b, from, to) {
	let m = 0;
	for (let i = from; i < to; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
	return m;
}

g('levelStart')(game, g('skinDebug'), 7, 'walk');
const { level, run } = game;
const N = level.N;
g('ctrlCopy')(game.skin, game.ctrl, level.solution);
g('levelApplyAll')(game);
check('solution_matches_target', maxDiff(run.y, level.target, 0, N) < 1e-9);

let dec = 0;
for (let x = 0; x < N; x++) dec = Math.max(dec, Math.abs(run.y[x] - level.base[x] - run.c1[x] - run.c2[x] - run.c3[x]));
check('decomposition_exact', dec < 1e-9, `max=${dec.toExponential(2)}`);

const before = Float64Array.from(run.y);
game.ctrl.a1[10] = 3; game.ctrl.a2[10] = 1; game.ctrl.a3t[10] = 0.3;
g('levelApply')(game, 10);
check('future_only', maxDiff(before, run.y, 0, 10) === 0 && maxDiff(before, run.y, 10, N) > 0);

const partial = Float64Array.from(run.y);
g('levelApplyAll')(game);
check('snapshot_resim_equals_full', maxDiff(partial, run.y, 0, N) < 1e-12);

const again = g('levelCreate')(game.skin, 7, 'walk');
check('seed_reproducible', maxDiff(again.target, level.target, 0, N) === 0);

g('solverAuto')(game, g('SOLVER_ALL'));
const sum = g('levelSummary')(game, g('levelSummaryCreate')(), N);
check('auto_all_solves', sum.solved >= 0.8, `solved=${sum.solved.toFixed(2)}`);

console.log(`fails=${fails}`);
process.exitCode = fails ? 1 : 0;
