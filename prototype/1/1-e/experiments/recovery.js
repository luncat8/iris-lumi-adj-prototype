// owns: recovery experiment: an unfixed 1st mistake at point k, points needed to be solved again
// edit for: perturbation, k set, acceptance

const { loadPage } = require('./load.js');
const page = loadPage();
const g = page.get;
const SEEDS = +(process.argv[2] || 20);
const DELTA = +(process.argv[3] || 2);
const KS = [5, 8, 11, 14, 17];
const ALL = g('SOLVER_ALL');
const game = { skin: null, level: null, ctrl: null, adj: null, run: null, mode: 'debug', cursor: 0, phase: 1 };
const skin = g(process.argv[4] || 'skinDebug');
const steps = [];
let skipped = 0;

// greedy from k+1 with all types; k itself stays wrong (the player moved on)
function recover(k) {
	const N = game.level.N;
	for (let x = k + 1; x < N; x++) {
		g('solverBest')(game, x, ALL);
		g('levelApply')(game, x);
		if (g('levelPointLoss')(game, x) < 1) return x - k;
	}
	return -1;
}

for (let s = 1; s <= SEEDS; s++) {
	for (const k of KS) {
		g('levelStart')(game, skin, s, 'flat');
		g('solverAuto')(game, ALL);
		if (g('levelPointLoss')(game, k) >= 1) { skipped++; continue; }
		const a1 = game.ctrl.a1;
		const old = skin.cards ? g('cardsValue')(game.level, a1[k]) : a1[k];
		const value = old + DELTA <= 3 ? old + DELTA : old - DELTA;
		a1[k] = skin.cards ? g('cardsIndex')(game.level, value) : value;
		g('levelApply')(game, k);
		steps.push(recover(k));
	}
}

const ok = steps.filter(v => v > 0).sort((a, b) => a - b);
const median = ok.length ? ok[ok.length >> 1] : -1;
const share = v => (steps.filter(s => s === v).length / steps.length).toFixed(2);
console.log(`recover_median=${median} recover_1step=${share(1)} recover_2step=${share(2)} recover_3step=${share(3)} recover_max=${ok.length ? ok[ok.length - 1] : -1} recover_fail=${share(-1)} cases=${steps.length} skipped=${skipped} delta=${DELTA} seeds=${SEEDS} skin=${skin.id}`);
