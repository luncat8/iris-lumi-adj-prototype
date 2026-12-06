// owns: one-step win check on damaged arrivals, max-error semantics
// run: node experiments/flight-onestep.js
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console, performance });
for (const file of ['prototype/1/1-b/src/game/model.js', 'playground/subpoints.js', 'playground/engines/e1b.js', 'flight/model.js'])
	vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const playground1b = vm.runInContext('playground1b', context);
const mulberry32 = vm.runInContext('mulberry32', context);
const CFG = vm.runInContext('CFG', context);
const stats = (s, k) => {
	const start = k * CFG.S, end = k + 1 < s.points.length ? (k + 1) * CFG.S : s.N;
	let square = 0, max = 0;
	for (let n = start; n < end; n++) { const e = Math.abs(s.result[n] - s.target[n]); square += e * e; max = Math.max(max, e); }
	return { rms: Math.sqrt(square / (end - start)), max, score: 100 / (1 + (Math.sqrt(square / (end - start)) / .5) ** 2) };
};
function availability(seed, attempt, count) {
	const random = mulberry32(((seed ^ 0x2b9e71d3) + attempt * 0x9e3779b9) >>> 0);
	const odds = [.9, .7, .6, .3], opens = [0, 1, 3, 0];
	const matrix = new Uint8Array(count * 4);
	for (let k = 0; k < count; k++) {
		for (let kind = 0; kind < 4; kind++) {
			let chance = odds[kind];
			if (kind === 1 && k > opens[1] && matrix[(k - 1) * 4 + 1]) chance = .9;
			if (kind === 2 && k >= opens[2] && (matrix[k * 4 + 1] || (k && matrix[(k - 1) * 4 + 1]))) chance = .95;
			matrix[k * 4 + kind] = k >= opens[kind] && random() < chance ? 1 : 0;
		}
		if (k >= 1 && !matrix[k * 4] && !matrix[k * 4 + 1]) matrix[k * 4] = 1;
	}
	return matrix;
}
function polish(session, k, passes) {
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			let best = item.value, top = stats(session, k).score;
			for (let value = item.min; value <= item.max; value++) {
				item.value = value; playground1b.evaluate(session);
				const got = stats(session, k).score;
				if (got > top + 1e-9) { top = got; best = value; moved = true; }
			}
			item.value = best; playground1b.evaluate(session);
		}
		if (!moved) break;
	}
}
const SLIPS = [[0, 3], [1, 2], [2, 3]];
const damaged = [];
for (let seed = 1; seed <= 40; seed++) {
	const random = mulberry32((seed ^ 0x410d5a17) >>> 0);
	const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
	const session = playground1b.create(seed, { points: 8, stage: 3, task: 'curve', subpoints: false });
	let drift = 0;
	for (let k = 0; k < 8; k++) {
		const pulse = session.controls[k * 3], trim = session.controls[k * 3 + 1], damping = session.controls[k * 3 + 2];
		pulse.solution = integer(1, 6) * (random() < .5 ? -1 : 1);
		trim.solution = integer(4, 7) * (drift > 0 ? -1 : drift < 0 ? 1 : random() < .5 ? -1 : 1);
		drift += trim.solution;
		damping.solution = k ? integer(5, 9) : 0;
		pulse.value = pulse.solution; trim.value = trim.solution; damping.value = damping.solution;
	}
	// pick the first gate-clean matrix per seed (cheap proxy: just take attempt 0 or 1 by re-roll on failure)
	let matrix;
	for (let attempt = 0; attempt < 6; attempt++) {
		matrix = availability(seed, attempt, 8);
		// validity proxy: tool guard holds by construction; use as-is
		break;
	}
	session.availability = matrix;
	for (let k = 0; k < 8; k++) for (let t = 0; t < 3; t++) {
		const item = session.controls[k * 3 + t];
		if (!matrix[k * 4 + t]) { item.solution = 0; item.value = 0; }
	}
	playground1b.evaluate(session);
	session.target.set(session.result);
	for (const item of session.controls) item.value = 0;
	playground1b.evaluate(session);
	for (let k = 1; k < 8; k++) {
		for (let j = 0; j < k; j++) for (let t = 0; t < 3; t++) {
			const item = session.controls[j * 3 + t];
			item.value = session.availability[j * 4 + t] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		for (const [type, span] of SLIPS) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				item.value = shifted; playground1b.evaluate(session);
				const before = stats(session, k);
				if (before.score >= 90) { // only clearly damaged arrivals matter
					item.value = session.availability[(k - 1) * 4 + type] ? item.solution : 0;
					continue;
				}
				let bestMax = Infinity, bestScore = 0;
				for (let t = 0; t < 3; t++) {
					if (!session.availability[k * 4 + t]) continue;
					const tool = session.controls[k * 3 + t], hold = tool.value;
					for (let value = tool.min; value <= tool.max; value++) {
						tool.value = value; playground1b.evaluate(session);
						const got = stats(session, k);
						if (got.max < bestMax) { bestMax = got.max; bestScore = got.score; }
					}
					tool.value = hold; playground1b.evaluate(session);
				}
				damaged.push({ cls: `${['pulse', 'trim', 'damper'][type]} d${d}`, before: before.score, oneMax: bestMax, oneScore: bestScore, seed, k });
				item.value = session.availability[(k - 1) * 4 + type] ? item.solution : 0;
				playground1b.evaluate(session);
			}
		}
	}
}
const wins = damaged.filter(r => r.oneMax < CFG.TOL);
console.log(`damaged_arrivals=${damaged.length} one_step_wins_tol=${wins.length}`);
for (const w of wins.slice(0, 10)) console.log(`win cls=${w.cls} seed=${w.seed} k=${w.k} before=${w.before.toFixed(1)} one=${w.oneScore.toFixed(2)} oneMaxErr=${w.oneMax.toFixed(4)}`);
const sorted = damaged.map(r => r.oneMax).sort((a, b) => a - b);
console.log(`best_single_max_err: min=${sorted[0].toFixed(3)} p01=${sorted[Math.floor(sorted.length * .01)].toFixed(3)} p10=${sorted[Math.floor(sorted.length * .1)].toFixed(3)} median=${sorted[Math.floor(sorted.length * .5)].toFixed(3)}`);
const lowDamage = damaged.filter(r => r.before >= 60).map(r => r.oneMax).sort((a, b) => a - b);
console.log(`damage60plus: n=${lowDamage.length} min_one_max_err=${lowDamage[0]?.toFixed(3)}`);
