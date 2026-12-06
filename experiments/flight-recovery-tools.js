// owns: measurement of which online tool sets recover which arrival mistakes
// run: node experiments/flight-recovery-tools.js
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
const score = (m, k) => m.reading(k, out).score;
const online = (m, k, t) => !!m.session.availability[k * 4 + t];
function pilot(m, k, types, passes = 6) {
	const s = m.session;
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (const type of types) {
			const item = s.controls[k * 3 + type];
			let best = item.value, top = score(m, k);
			for (let value = item.min; value <= item.max; value++) {
				item.value = value; evaluate(s);
				if (score(m, k) > top + 1e-9) { top = score(m, k); best = value; moved = true; }
			}
			item.value = best; evaluate(s);
		}
		if (!moved) break;
	}
	return score(m, k);
}
// recovery for trim d1/d2 split by which tools are online at the arrival sector
const box = new Map();
for (let seed = 1; seed <= 12; seed++) {
	const m = makeMission(seed);
	for (let k = 1; k < m.count; k++) {
		for (let j = 0; j < k; j++) for (let t = 0; t < 3; t++) {
			const item = m.session.controls[j * 3 + t];
			item.value = online(m, j, t) ? item.solution : 0;
		}
		evaluate(m.session);
		const kept = m.session.controls.map(item => item.value);
		for (const delta of [1, 2]) {
			const item = m.session.controls[(k - 1) * 3 + 1];
			if (!online(m, k - 1, 1)) continue;
			for (const sign of [1, -1]) {
				const shifted = Math.max(item.min, Math.min(item.max, item.value + sign * delta));
				if (shifted === item.value) continue;
				item.value = shifted; evaluate(m.session);
				const tools = [0, 1, 2].filter(t => online(m, k, t));
				const key = `d${delta} tools=${tools.map(t => ['P', 'T', 'D'][t]).join('')}`;
				const got = pilot(m, k, tools);
				if (!box.has(key)) box.set(key, { n: 0, sum: 0, mid: 0, good: 0 });
				const b = box.get(key);
				b.n++; b.sum += got; if (got >= 60) b.mid++; if (got >= 85) b.good++;
				m.session.controls.forEach((item, i) => { item.value = kept[i]; });
				evaluate(m.session);
			}
		}
	}
}
for (const [key, b] of [...box].sort()) console.log(`key=${key} n=${b.n} recovered_mean=${(b.sum / b.n).toFixed(1)} mid60=${Math.round(100 * b.mid / b.n)}% good85=${Math.round(100 * b.good / b.n)}%`);
