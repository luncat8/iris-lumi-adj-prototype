// owns: solvability experiment: greedy auto-solve per adj type mask over many seeds
// edit for: seeds, masks, acceptance thresholds

const { loadPage } = require('./load.js');
const page = loadPage();
const g = page.get;
const SEEDS = +(process.argv[2] || 20);
const MASKS = [[1, 'a1'], [2, 'a2'], [4, 'a3'], [3, 'a12'], [5, 'a13'], [6, 'a23'], [7, 'all']];
const game = { skin: null, level: null, ctrl: null, adj: null, run: null };
const sum = g('levelSummaryCreate')();
const skin = g(process.argv[3] || 'skinDebug');
const t0 = Date.now();

for (const [mask, name] of MASKS) {
	const acc = { solved: 0, b0: 0, b1: 0, b2: 0, max: 0 };
	for (let s = 1; s <= SEEDS; s++) {
		g('levelStart')(game, skin, s, 'flat');
		g('solverAuto')(game, mask);
		g('levelSummary')(game, sum, game.level.N);
		acc.solved += sum.solved / SEEDS; acc.max += sum.max / SEEDS;
		acc.b0 += sum.band[0] / SEEDS; acc.b1 += sum.band[1] / SEEDS; acc.b2 += sum.band[2] / SEEDS;
	}
	console.log(`mask=${name} band1=${acc.b0.toFixed(3)} band2=${acc.b1.toFixed(3)} band3=${acc.b2.toFixed(3)} max=${acc.max.toFixed(3)} solved=${acc.solved.toFixed(2)} seeds=${SEEDS} skin=${skin.id}`);
}
console.log(`time_ms=${Date.now() - t0}`);
