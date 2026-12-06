// owns: final prototype of recovery-gated flight generation, numbers before porting
// run: node experiments/flight-gate.js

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
const SLIPS = [[0, 3, 55], [1, 1, 55], [2, 3, 55]];
function gate(session) {
	let misses = 0;
	for (let k = 1; k < session.points.length; k++) {
		for (let j = 0; j < k; j++) for (let t = 0; t < 3; t++) {
			const item = session.controls[j * 3 + t];
			item.value = session.availability[j * 4 + t] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		const rows = [...SLIPS];
		if (session.availability[(k - 1) * 4 + 1]) rows.push([1, 2, 0]);
		for (const [type, span, floor] of rows) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				const tools = session.controls.slice(k * 3, k * 3 + 3).map(item => item.value);
				const slipped = item.value;
				item.value = shifted; playground1b.evaluate(session);
				const before = score(session, k);
				const got = polish(session, k, 2);
				if (got < floor || (floor === 0 && got < before + 15)) misses++;
				item.value = slipped;
				session.controls[k * 3].value = tools[0];
				session.controls[k * 3 + 1].value = tools[1];
				session.controls[k * 3 + 2].value = tools[2];
				playground1b.evaluate(session);
			}
		}
	}
	return misses;
}
function gatedCreate(seed, count = 8, cap = 8) {
	const random = mulberry32((seed ^ 0x410d5a17) >>> 0);
	const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
	const session = playground1b.create(seed, { points: count, stage: 3, task: 'curve', subpoints: false });
	let drift = 0, best = null, used = cap;
	for (let attempt = 0; attempt < cap; attempt++) {
		used = attempt + 1;
		const matrix = availability(seed, attempt, count);
		drift = 0;
		for (let k = 0; k < count; k++) {
			const pulse = session.controls[k * 3], trim = session.controls[k * 3 + 1], damping = session.controls[k * 3 + 2];
			pulse.solution = integer(1, 6) * (random() < .5 ? -1 : 1);
			trim.solution = integer(4, 7) * (drift > 0 ? -1 : drift < 0 ? 1 : random() < .5 ? -1 : 1);
			drift += trim.solution;
			damping.solution = k ? integer(5, 9) : 0;
			pulse.value = pulse.solution; trim.value = trim.solution; damping.value = damping.solution;
		}
		session.availability = matrix;
		for (let k = 0; k < count; k++) for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			if (!matrix[k * 4 + type]) { item.solution = 0; item.value = 0; }
		}
		playground1b.evaluate(session);
		session.target.set(session.result);
		for (const item of session.controls) item.value = 0;
		playground1b.evaluate(session);
		const misses = gate(session);
		if (!best || misses < best.misses)
			best = { misses, availability: matrix, target: Float64Array.from(session.target), solutions: session.controls.map(item => item.solution) };
		if (!best.misses) break;
	}
	session.availability = best.availability;
	session.controls.forEach((item, i) => { item.solution = best.solutions[i]; item.value = 0; });
	session.target.set(best.target);
	playground1b.evaluate(session);
	return { session, misses: best.misses, used };
}

const attemptLog = [], missLog = [];
const recovery = new Map(), single = new Map();
let sloppy = 0;
const SLOPPY_SEEDS = 10;
for (let seed = 1; seed <= 30; seed++) {
	const t0 = performance.now();
	const { session, misses, used } = gatedCreate(seed);
	if (seed <= 5) console.log(`create_ms seed=${seed} ${(performance.now() - t0).toFixed(0)} attempts=${used} misses_left=${misses}`);
	attemptLog.push(used); missLog.push(misses);
	const record = (map, key, value) => {
		if (!map.has(key)) map.set(key, { n: 0, sum: 0, low: 101, top: 0 });
		const box = map.get(key);
		box.n++; box.sum += value; box.low = Math.min(box.low, value); box.top = Math.max(box.top, value);
	};
	for (let k = 1; k < session.points.length; k++) {
		for (let j = 0; j < k; j++) for (let t = 0; t < 3; t++) {
			const item = session.controls[j * 3 + t];
			item.value = session.availability[j * 4 + t] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		const kept = session.controls.slice(k * 3, k * 3 + 3).map(item => item.value);
		const rows = [[0, 3], [1, 2], [2, 3]];
		for (const [type, span] of rows) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				item.value = shifted; playground1b.evaluate(session);
				const before = score(session, k);
				if (before < 99) {
					let one = before;
					for (let t = 0; t < 3; t++) {
						if (!session.availability[k * 4 + t]) continue;
						const tool = session.controls[k * 3 + t], hold = tool.value;
						for (let value = tool.min; value <= tool.max; value++) {
							tool.value = value; playground1b.evaluate(session);
							one = Math.max(one, score(session, k));
						}
						tool.value = hold; playground1b.evaluate(session);
					}
					record(single, `${['pulse', 'trim', 'damper'][type]} d${d}`, one);
				}
				record(recovery, `${['pulse', 'trim', 'damper'][type]} d${d}`, polish(session, k, 8));
				item.value = session.availability[(k - 1) * 4 + type] ? item.solution : 0;
				session.controls[k * 3].value = kept[0];
				session.controls[k * 3 + 1].value = kept[1];
				session.controls[k * 3 + 2].value = kept[2];
				playground1b.evaluate(session);
			}
		}
	}
	if (seed <= SLOPPY_SEEDS) {
		const rng = mulberry32(seed * 7919 + 31);
		for (let k = 0; k < session.points.length; k++) {
			polish(session, k, 4);
			const offered = [0, 1, 2].filter(t => session.availability[k * 4 + t]);
			if (offered.length && rng() < .5) {
				const item = session.controls[k * 3 + offered[Math.floor(rng() * offered.length)]];
				item.value = Math.max(item.min, Math.min(item.max, item.value + (rng() < .5 ? 1 : -1) * (1 + Math.floor(rng() * 2))));
				playground1b.evaluate(session);
			}
		}
		let sum = 0;
		for (let k = 0; k < session.points.length; k++) sum += score(session, k);
		sloppy += sum / session.points.length / SLOPPY_SEEDS;
	}
}
console.log(`attempts_used: max=${Math.max(...attemptLog)} mean=${(attemptLog.reduce((a, b) => a + b, 0) / attemptLog.length).toFixed(2)}`);
console.log(`gate_misses_left: routes_with_misses=${missLog.filter(m => m > 0).length}/${missLog.length} worst=${Math.max(...missLog)}`);
for (const [key, box] of [...recovery].sort())
	console.log(`recovery key=${key} n=${box.n} mean=${(box.sum / box.n).toFixed(1)} min=${box.low.toFixed(1)}`);
for (const [key, box] of [...single].sort())
	console.log(`single key=${key} n=${box.n} mean=${(box.sum / box.n).toFixed(1)} max=${box.top.toFixed(1)}`);
console.log(`sloppy_player_average=${sloppy.toFixed(1)} over ${SLOPPY_SEEDS} routes`);
