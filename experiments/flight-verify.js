// owns: harness sanity check - witness scores and direct slip effects
// run: node experiments/flight-verify.js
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
const m = makeMission(1);
// witness check: all online controls at solution
for (let k = 0; k < m.count; k++) {
	for (let t = 0; t < 3; t++) {
		const item = m.session.controls[k * 3 + t];
		item.value = online(m, k, t) ? item.solution : 0;
	}
}
evaluate(m.session);
console.log('witness scores:', Array.from({ length: m.count }, (_, k) => score(m, k).toFixed(1)).join(' '));
// slip pulse at sector 0 by +1, print errors at every sector
const pulse0 = m.session.controls[0];
console.log('pulse0 solution', pulse0.solution, '-> value', pulse0.value + 1);
pulse0.value += 1; evaluate(m.session);
for (let k = 0; k < m.count; k++) {
	const s = m.session, n0 = s.points[k], end = k + 1 < m.count ? s.points[k + 1] : s.N;
	const errs = [];
	for (let n = n0; n < end; n++) errs.push((s.result[n] - s.target[n]).toFixed(2));
	console.log(`k=${k} score=${score(m, k).toFixed(1)} errs=[${errs.join(' ')}]`);
}
