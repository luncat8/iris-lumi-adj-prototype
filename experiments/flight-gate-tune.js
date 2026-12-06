// owns: gate parameter tuning - per-class miss rates across floors and pilot passes
// run: node experiments/flight-gate-tune.js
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
const score = (s, k) => {
	const start = k * CFG.S, end = k + 1 < s.points.length ? (k + 1) * CFG.S : s.N;
	let square = 0;
	for (let n = start; n < end; n++) { const e = s.result[n] - s.target[n]; square += e * e; }
	return 100 / (1 + (Math.sqrt(square / (end - start)) / .5) ** 2);
};
function polish(session, k, passes) {
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			let best = item.value, top = score(session, k);
			for (let value = item.min; value <= item.max; value++) {
				item.value = value; playground1b.evaluate(session);
				const got = score(session, k);
				if (got > top + 1e-9) { top = got; best = value; moved = true; }
			}
			item.value = best; playground1b.evaluate(session);
		}
		if (!moved) break;
	}
	return score(session, k);
}
function availability(seed, count) {
	const random = mulberry32((seed ^ 0x2b9e71d3) >>> 0);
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
// collect every (route, sector, slip) recovery value once with high passes, then
// evaluate tuning combos offline against the recorded values
const samples = [];
for (let seed = 1; seed <= 30; seed++) {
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
	const matrix = availability(seed, 8);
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
		for (const [type, span] of [[0, 3], [1, 2], [2, 3]]) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				const tools = session.controls.slice(k * 3, k * 3 + 3).map(item => item.value);
				const slipped = item.value;
				item.value = shifted; playground1b.evaluate(session);
				const before = score(session, k);
				const two = polish(session, k, 2), three = polish(session, k, 3), eight = polish(session, k, 8);
				samples.push({ seed, k, type, d, before, two, three, eight, tools: [0, 1, 2].filter(t => session.availability[k * 4 + t]).map(t => 'PTD'[t]).join('') || '-' });
				item.value = slipped;
				session.controls[k * 3].value = tools[0];
				session.controls[k * 3 + 1].value = tools[1];
				session.controls[k * 3 + 2].value = tools[2];
				playground1b.evaluate(session);
			}
		}
	}
}
for (const passes of [2, 3]) {
	const key = passes === 2 ? 'two' : 'three';
	for (const floor of [50, 55, 60]) {
		const perClass = {};
		for (const s of samples) {
			const cls = `${['pulse', 'trim', 'damper'][s.type]} d${s.d}`;
			perClass[cls] = perClass[cls] || { n: 0, miss: 0 };
			perClass[cls].n++;
			const got = Math.max(s[key], s.before + 20 * (s.type === 1 && s.d === 2 ? 0 : -1));
			if (s[key] < floor || (s.type === 1 && s.d === 2 && s[key] < s.before + 20)) perClass[cls].miss++;
		}
		const total = Object.values(perClass).reduce((a, b) => ({ n: a.n + b.n, miss: a.miss + b.miss }), { n: 0, miss: 0 });
		const detail = Object.entries(perClass).map(([c, b]) => `${c}:${b.miss}/${b.n}`).join(' ');
		console.log(`passes=${passes} floor=${floor} total_miss=${total.miss}/${total.n} ${detail}`);
	}
}
// per-route perfect-matrix feasibility at the chosen tuning
for (const passes of [2, 3]) {
	const key = passes === 2 ? 'two' : 'three';
	for (const floor of [55, 60]) {
		const perSeed = {};
		for (const s of samples) {
			if (s[key] < floor || (s.type === 1 && s.d === 2 && s[key] < s.before + 20)) perSeed[s.seed] = (perSeed[s.seed] || 0) + 1;
		}
		console.log(`passes=${passes} floor=${floor} seeds_with_misses=${Object.keys(perSeed).length}/30 worst_route_misses=${Math.max(0, ...Object.values(perSeed))}`);
	}
}
