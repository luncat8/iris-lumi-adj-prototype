// owns: measurement of flight recovery from imperfect seals and one-step fixability
// run: node experiments/flight-recovery.js

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console, performance });
for (const file of ['prototype/1/1-b/src/game/model.js', 'playground/subpoints.js', 'playground/engines/e1b.js', 'flight/model.js'])
	vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const makeMission = seed => vm.runInContext(`flightMission(flightScenario(), ${seed})`, context);
const evaluate = session => vm.runInContext('playground1b.evaluate', context)(session);

const out = { rms: 0, bias: 0, score: 0 };
const score = (mission, k) => mission.reading(k, out).score;
const online = (mission, k, type) => !!mission.session.availability[k * 4 + type];

// exhaustive coordinate descent over the given tool set, generous passes
function pilot(mission, k, types, passes = 8) {
	const s = mission.session;
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (const type of types) {
			const item = s.controls[k * 3 + type];
			let best = item.value, top = score(mission, k);
			for (let value = item.min; value <= item.max; value++) {
				item.value = value; evaluate(s);
				const got = score(mission, k);
				if (got > top + 1e-9) { top = got; best = value; moved = true; }
			}
			item.value = best; evaluate(s);
		}
		if (!moved) break;
	}
	return score(mission, k);
}

// best result reachable with any single online slider move from the arrival state
function singleStep(mission, k) {
	const s = mission.session;
	let best = score(mission, k);
	for (let type = 0; type < 3; type++) {
		if (!online(mission, k, type)) continue;
		const item = s.controls[k * 3 + type], keep = item.value;
		for (let value = item.min; value <= item.max; value++) {
			item.value = value; evaluate(s);
			best = Math.max(best, score(mission, k));
		}
		item.value = keep; evaluate(s);
	}
	return best;
}

const stats = new Map();
function record(key, arrival, recovered, single) {
	const box = stats.get(key) || { n: 0, arrival: 0, recovered: 0, mid: 0, good: 0, single: 0, fixed: 0 };
	box.n++; box.arrival += arrival; box.recovered += recovered;
	if (recovered >= 60) box.mid++;
	if (recovered >= 85) box.good++;
	box.single = Math.max(box.single, single);
	if (single >= 99.9) box.fixed++;
	stats.set(key, box);
}

const SEEDS = 12, MISTAKES = [1, 2, 3];
const later = { 1: [], 2: [], 3: [] };
for (let seed = 1; seed <= SEEDS; seed++) {
	const mission = makeMission(seed);
	for (let k = 1; k < mission.count; k++) {
		// sectors 0..k-1 fly perfect, then one online tool of the k-1 seal slips by delta
		for (let j = 0; j < k; j++) for (let type = 0; type < 3; type++) {
			const item = mission.session.controls[j * 3 + type];
			item.value = online(mission, j, type) ? item.solution : 0;
		}
		evaluate(mission.session);
		const kept = mission.session.controls.map(item => item.value);
		for (let type = 0; type < 3; type++) {
			if (!online(mission, k - 1, type)) continue;
			const item = mission.session.controls[(k - 1) * 3 + type];
			for (const delta of MISTAKES) for (const sign of [1, -1]) {
				const shifted = Math.max(item.min, Math.min(item.max, item.value + sign * delta));
				if (shifted === item.value) continue;
				item.value = shifted; evaluate(mission.session);
				record(['pulse', 'trim', 'damper'][type] + ' d' + delta,
					score(mission, k),
					pilot(mission, k, [0, 1, 2].filter(t => online(mission, k, t))),
					singleStep(mission, k));
				later[delta].push(score(mission, Math.min(k + 1, mission.count - 1)));
				later[delta].push(score(mission, Math.min(k + 2, mission.count - 1)));
				mission.session.controls.forEach((item, i) => { item.value = kept[i]; });
				evaluate(mission.session);
			}
		}
	}
}
for (const [key, box] of [...stats].sort()) {
	const avg = field => (box[field] / box.n).toFixed(1);
	console.log(`key=${key} n=${box.n} arrival=${avg('arrival')} recovered=${avg('recovered')} mid60=${Math.round(100 * box.mid / box.n)}% good85=${Math.round(100 * box.good / box.n)}% single_best=${box.single.toFixed(1)} single_fullfix=${box.fixed}`);
}
for (const delta of MISTAKES) {
	const sum = later[delta].reduce((a, b) => a + b, 0), mean = sum / later[delta].length;
	const sorted = [...later[delta]].sort((a, b) => a - b);
	console.log(`delta=${delta} score_two_sectors_later_mean=${mean.toFixed(1)} p10=${sorted[Math.floor(sorted.length * .1)].toFixed(1)} p50=${sorted[Math.floor(sorted.length * .5)].toFixed(1)}`);
}
