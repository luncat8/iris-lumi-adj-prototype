// owns: playground L1 smoke — every engine generate/evaluate/autoFit/solution/subpoints, no throw
// edit for: engine contract checks

const { loadPage } = require('../experiments/load.js');
const page = loadPage();
const g = page.get;

const engines = [g('e1e'), g('e1a'), g('e1b'), g('e1cA'), g('e1cB'), g('e1cC'), g('eqwen'), g('eclaude')];
let fails = 0;

function check(name, ok, detail) {
	console.log(`check=${name} ok=${ok ? 1 : 0}${detail ? ' ' + detail : ''}`);
	if (!ok) fails++;
}

for (const eng of engines) {
	const tag = eng.id;
	try {
		const mode = (eng.baseModes && eng.baseModes[0]) || 'flat';
		eng.generate(7, mode);
		const ev = eng.evaluate();
		const N = eng.N;
		check(tag + '_generate', ev.result.length === N, `N=${N} cols=${eng.gridXs.length}`);

		const r = eng.autoFit(7);
		check(tag + '_autofit', typeof r.solved === 'number' && r.maxErr >= 0,
			`solved=${r.solved.toFixed(2)} max=${r.maxErr.toFixed(3)}`);

		eng.showSolution();
		const ev2 = eng.evaluate();
		let maxE = 0;
		for (let i = 0; i < N; i++) maxE = Math.max(maxE, Math.abs(ev2.result[i] - eng.session.target[i]));
		check(tag + '_solution', maxE < eng.tol + 1e-6, `max=${maxE.toFixed(4)} tol=${eng.tol}`);

		eng.resetControls();
		eng.setSubpoints(true);
		const ev3 = eng.evaluate();
		check(tag + '_subpoints', ev3.result.length === N, 'ok');
		eng.setSubpoints(false);
	} catch (e) {
		check(tag + '_throw', false, e.message);
	}
}

// subpoints reproducibility: same seed -> same locked columns for the 3rd type
try {
	const a = g('e1e'); a.generate(42, 'flat'); a.setSubpoints(true);
	const lockedA = a.controls.filter(c => c.type === 3).map(c => a.gridXs.filter((_, i) => !c.avail(i)));
	const b = g('e1e'); b.generate(42, 'flat'); b.setSubpoints(true);
	const lockedB = b.controls.filter(c => c.type === 3).map(c => b.gridXs.filter((_, i) => !c.avail(i)));
	check('subpoints_reproducible', JSON.stringify(lockedA) === JSON.stringify(lockedB), 'same seed same mask');
} catch (e) {
	check('subpoints_reproducible', false, e.message);
}

console.log(`fails=${fails}`);
process.exitCode = fails ? 1 : 0;
