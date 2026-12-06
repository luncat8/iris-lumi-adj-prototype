// owns: courier approach scoring, causality and checkpoint regression tests
// edit for: trajectory forecasts, seeded targets and record lifecycle

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { testRoot } = require('./load.js');
const context = vm.createContext({ console, performance });
for (const file of ['prototype/1/1-b/src/game/model.js', 'playground/subpoints.js', 'playground/engines/e1b.js', 'flight/model.js']) {
	vm.runInContext(fs.readFileSync(path.join(testRoot, file), 'utf8'), context, { filename: file });
}
const run = vm.runInContext('flightMission(flightScenario())', context);
const reading = {};
const score = k => run.reading(k, reading).score;
const initial = Array.from(run.session.result);
const next = score(1);
assert.equal(run.sector, 0);
run.advance(); assert.equal(run.sector, 0);
run.set(1, 8);
assert.notEqual(score(1), next, 'Forecast reacts to the current sector');
assert.equal(run.session.controls[4].value, 0, 'Forecast does not optimize the next sector');
assert.equal(run.arrival[1], next);
run.undo(); assert.deepEqual(Array.from(run.session.result), initial);
run.set(0, 4); run.reset(); assert.deepEqual(Array.from(run.session.result), initial);
run.commit(); const first = run.total(); run.commit(); assert.equal(run.total(), first);
run.advance(); assert.equal(run.sector, 1);
const past = Array.from(run.session.result.slice(0, 6));
run.set(0, 9); assert.deepEqual(Array.from(run.session.result.slice(0, 6)), past);
run.commit(); run.back(); assert.equal(run.sector, 0); assert.equal(run.total(), 0);
run.back(); assert.equal(run.sector, 0);
run.commit(); run.advance(); run.commit(); run.advance(); run.back(); run.back();
assert.equal(run.sector, 1, 'Only one sector behind the frontier may be revisited');
run.restart(); assert.deepEqual(Array.from(run.session.result), initial);
for (let k = 0; k < run.count; k++) {
	for (let type = 0; type < 3; type++) run.set(type, run.control(type).solution);
	assert.ok(Math.abs(score(k) - 100) < 1e-8, 'Seeded witness must reach the safe path');
	run.commit(); run.advance();
}
assert.equal(run.finished, true); assert.ok(Math.abs(run.total() - 800) < 1e-8);
run.back(); assert.equal(run.finished, false); assert.equal(run.sector, 6);
assert.equal(run.records[6], -1); assert.equal(run.records[7], -1);
console.log('Courier mission: scoring, forecast, redo and completion passed.');

let average = 0;
for (let seed = 1; seed <= 10; seed++) {
	const trial = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context), out = {};
	for (let k = 0; k < trial.count; k++) {
		for (let pass = 0; pass < 3; pass++) for (let type = 0; type < 3; type++) {
			const control = trial.control(type);
			let best = control.value, bestScore = trial.reading(k, out).score;
			for (let value = control.min; value <= control.max; value++) {
				trial.set(type, value);
				const result = trial.reading(k, out).score;
				if (result > bestScore + 1e-9) { best = value; bestScore = result; }
			}
			trial.set(type, best);
		}
		trial.commit(); trial.advance();
	}
	average += trial.total() / trial.count / 10;
}
assert.ok(average > 85, `Feedback-only player average ${average} should reach the mission goal`);
console.log(`Courier balance: feedback-only player averaged ${average.toFixed(1)} over 10 routes.`);
