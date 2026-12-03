// owns: human-like playthrough experiment: solverHuman over many seeds, solved/bands/max
// edit for: seeds, acceptance thresholds

const { loadPage } = require('./load.js');
const page = loadPage();
const g = page.get;
const SEEDS = +(process.argv[2] || 20);
const game = { skin: null, level: null, ctrl: null, adj: null, run: null };
const sum = g('levelSummaryCreate')();
const skin = g(process.argv[3] || 'skinDebug');
const t0 = Date.now();

let acc = { solved: 0, b0: 0, b1: 0, b2: 0, max: 0 };
for (let s = 1; s <= SEEDS; s++) {
	g('levelStart')(game, skin, s, 'flat');
	g('solverHuman')(game);
	g('levelSummary')(game, sum, game.level.N);
	acc.solved += sum.solved / SEEDS; acc.max += sum.max / SEEDS;
	acc.b0 += sum.band[0] / SEEDS; acc.b1 += sum.band[1] / SEEDS; acc.b2 += sum.band[2] / SEEDS;
}
console.log(`mask=human band1=${acc.b0.toFixed(3)} band2=${acc.b1.toFixed(3)} band3=${acc.b2.toFixed(3)} max=${acc.max.toFixed(3)} solved=${acc.solved.toFixed(2)} seeds=${SEEDS} skin=${skin.id}`);
console.log(`time_ms=${Date.now() - t0}`);
