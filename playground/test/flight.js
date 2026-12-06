// owns: courier approach scoring, causality, availability and assist regression tests
// edit for: trajectory forecasts, seeded targets, assist tiers and record lifecycle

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
run.set(0, 8);
assert.notEqual(score(1), next, 'Forecast reacts to the current sector');
assert.equal(run.session.controls[4].value, 0, 'Forecast does not optimize the next sector');
assert.equal(run.arrival[1], next);
run.undo(); assert.deepEqual(Array.from(run.session.result), initial);
run.set(0, 4); run.reset(); assert.deepEqual(Array.from(run.session.result), initial);
run.commit(); const first = run.total(); run.commit(); assert.equal(run.total(), first);
run.advance(); assert.equal(run.sector, 1);
const past = Array.from(run.session.result.slice(0, 6));
run.set(0, 9); assert.deepEqual(Array.from(run.session.result.slice(0, 6)), past);
run.commit(); const recorded = run.total();
run.back(); assert.equal(run.sector, 0); assert.equal(run.total(), recorded);
run.back(); assert.equal(run.sector, 0);
run.commit(); run.advance(); run.commit(); run.advance(); run.back(); run.back();
assert.equal(run.sector, 0, 'Any earlier sector may be reopened');
assert.equal(run.total(), recorded, 'Visiting earlier chapters preserves all records');
run.restart(); assert.deepEqual(Array.from(run.session.result), initial);
for (let k = 0; k < run.count; k++) {
	for (let type = 0; type < 3; type++) run.set(type, run.control(type).solution);
	assert.ok(Math.abs(score(k) - 100) < 1e-8, 'Seeded witness must reach the safe path');
	run.commit(); run.advance();
}
assert.equal(run.finished, true); assert.ok(Math.abs(run.total() - 800) < 1e-8);
const settled = Array.from(run.session.result);
run.assist(100);
assert.deepEqual(Array.from(run.session.result), settled, 'Assist stands down after completion');
run.back(); assert.equal(run.finished, false); assert.equal(run.sector, 6);
assert.ok(run.records[6] >= 0 && run.records[7] >= 0, 'Visiting a completed route preserves its scores');

// chapter navigation: forward jumps record every sector crossed, backward jumps reopen
run.restart();
run.goto(3);
assert.equal(run.sector, 3);
assert.ok(run.records[0] >= 0 && run.records[1] >= 0 && run.records[2] >= 0, 'A forward jump records every sector it crosses');
assert.equal(run.records[3], -1, 'The destination sector stays open');
const jumped = run.total();
run.restart();
for (let k = 0; k < 3; k++) { run.commit(); run.advance(); }
assert.equal(run.sector, 3);
assert.equal(run.total(), jumped, 'A jump records the same scores as moving one sector at a time');
const beforeVisit = Array.from(run.records);
const valuesBeforeVisit = run.session.controls.map(item => item.value);
run.goto(1);
assert.equal(run.sector, 1);
assert.ok(run.records[0] >= 0, 'Sectors before the reopened one stay locked');
assert.deepEqual(Array.from(run.records), beforeVisit, 'Backward navigation preserves every record');
assert.deepEqual(run.session.controls.map(item => item.value), valuesBeforeVisit, 'Navigation preserves settings');
run.goto(run.sector);
assert.equal(run.sector, 1);
assert.ok(run.records[1] >= 0, 'Opening the current sector seals it');
run.goto(run.count - 1);
assert.equal(run.sector, run.count - 1);
assert.equal(run.records[run.count - 1], -1, 'The final sector stays open for tuning');
run.goto(run.sector);
assert.equal(run.finished, true, 'Sealing the final sector completes the mission');
run.goto(0);
assert.equal(run.finished, false, 'Opening an earlier point after completion reopens the approach');
assert.ok(run.records.every(value => value >= 0), 'Completed records survive navigation');
run.set(0, run.control(0).value === 9 ? 8 : 9);
assert.ok(run.records.every(value => value === -1), 'An actual edit still invalidates affected records');

// availability: progressive unlock windows, seeded rolls and locked edits
run.restart();
assert.equal(run.available(0), true, 'The pulse is offered at point 1');
assert.equal(run.available(1), false, 'Trim is closed at point 1');
assert.equal(run.available(2), false, 'Damper is closed at point 1');
assert.equal(run.available(3), false, 'This route opens no minigame at point 1');
run.set(1, 5); assert.equal(run.control(1).value, 0, 'Locked tools reject edits');
const matrix = Array.from(run.session.availability);
run.restart();
assert.deepEqual(Array.from(run.session.availability), matrix, 'Availability rolls from the route seed');
run.commit(); run.advance();
assert.equal(run.available(1), false, 'Trim stays closed at point 2 on this route');
assert.equal(run.available(2), false, 'Damper stays closed at point 2');
run.commit(); run.advance();
assert.equal(run.available(2), false, 'Damper stays closed at point 3');

// minigame assist: availability gate, then the 90% and 100% tiers at point 2
run.restart();
const idle = Array.from(run.session.result);
run.assist(90);
assert.deepEqual(Array.from(run.session.result), idle, 'Without the minigame the assist never runs');
assert.equal(run.minigame[0], 0, 'A blocked assist records no result');
run.commit(); run.advance();
assert.equal(run.available(3), true, 'Point 2 opens the minigame');
run.commit();
const arrival = run.arrival[0];
run.assist(90);
assert.ok(score(1) > arrival, '90% improves the current sector');
assert.ok(run.records[0] >= 0, '90% leaves the previous record alone');
assert.equal(run.records[1], -1, 'Assist reopens the sector it edited');
run.assist(100);
assert.ok(score(0) > 99 && score(1) > 99, '100% solves previous and current together');
assert.ok(run.records[0] < 0, '100% reopens the previous record it changed');

// degraded tiers at point 7: scope, precision scaling and the arrival floor
function solvedPoint5() {
	const trial = vm.runInContext('flightMission(flightScenario())', context);
	for (let k = 0; k < 6; k++) {
		for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
		trial.commit(); trial.advance();
	}
	return trial;
}
const partial = solvedPoint5(), fuller = solvedPoint5();
assert.equal(partial.sector, 6);
assert.equal(partial.available(3), true, 'Point 7 opens the minigame');
assert.equal(partial.available(1), false, 'This route keeps trim offline at point 7');
assert.equal(partial.available(2), true, 'This route keeps the damper online at point 7');
const start = partial.arrival[0];
partial.commit(); fuller.commit();
partial.assist(40);
fuller.assist(80);
assert.ok(fuller.reading(6, reading).score >= partial.reading(6, reading).score - 1e-9, 'A better minigame result never helps less');
assert.ok(fuller.reading(6, reading).score >= start - 1e-9, 'Degraded assist never scores below where it started');
assert.ok(fuller.reading(6, reading).score >= fuller.arrival[0] - 1e-9, 'Degraded assist never lands below arrival');
assert.equal(fuller.control(0).value, 0, 'Degraded assist leaves the pulse alone');
assert.equal(fuller.records[6], -1, 'Assist reopens the record it edited');
assert.equal(partial.minigame[6], 40, 'Slider result is stored per point');
assert.equal(fuller.minigame[6], 80);
const sunk = solvedPoint5();
sunk.commit(); sunk.set(0, 9);
assert.ok(sunk.reading(6, reading).score < sunk.arrival[0], 'A bad pulse drops the sector below arrival');
sunk.assist(50);
assert.ok(sunk.reading(6, reading).score >= sunk.arrival[0] - 1e-9, 'Degraded assist restores at least the arrival score');
const skipped = solvedPoint5();
skipped.commit(); const kept = skipped.records[6];
skipped.assist(0);
assert.equal(skipped.records[6], kept, 'A skipped minigame changes nothing');
assert.ok(skipped.reading(6, reading).score >= skipped.arrival[0] - 1e-9);

// a forward jump records only the sectors it crosses: a sector the assist reopened
// earlier stays open and must be re-recorded before the mission completes
const reopened = vm.runInContext('flightMission(flightScenario())', context);
for (let k = 0; k < 4; k++) {
	for (let type = 0; type < 3; type++) if (reopened.available(type)) reopened.set(type, reopened.control(type).solution);
	reopened.commit(); reopened.advance();
}
reopened.commit(); reopened.advance();
reopened.commit(); reopened.advance();
reopened.commit();
reopened.assist(100);
assert.equal(reopened.records[5], -1, 'The pair assist reopens the previous sector');
reopened.goto(7);
assert.equal(reopened.sector, 7);
assert.equal(reopened.records[5], -1, 'A forward jump does not re-record an earlier reopened sector');
assert.equal(reopened.finished, false, 'The mission stays open until the reopened sector is re-recorded');
reopened.goto(5);
reopened.goto(7);
reopened.goto(7);
assert.equal(reopened.finished, true, 'Re-recording the reopened sector and sealing the final one completes the mission');

// helper access: full tiers fly offline tools, degraded tiers never touch them.
// A bad trim locked at point 6 sends a slope and wave mess into point 8, whose pulse
// and damper are offline there — only the helper can fly them.
function messyPoint8() {
	const trial = vm.runInContext('flightMission(flightScenario())', context);
	for (let k = 0; k < 5; k++) {
		for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
		trial.commit(); trial.advance();
	}
	for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
	trial.set(1, trial.control(1).solution > 0 ? -9 : 9);
	trial.commit(); trial.advance();
	for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
	trial.commit(); trial.advance();
	return trial;
}
const helped = messyPoint8();
helped.commit();
const drifted = helped.reading(7, reading).score;
helped.assist(90);
assert.ok(helped.reading(7, reading).score > drifted, 'A full tier improves the sector it assists');
assert.notEqual(helped.control(0).value, 0, 'The full tier flies the offline pulse');
assert.notEqual(helped.control(2).value, 0, 'The full tier flies the offline damper');
assert.ok(helped.records[6] >= 0, 'The 90% tier leaves the previous record alone');
assert.equal(helped.records[7], -1, 'The assist reopens the sector it edited');
helped.set(0, 3);
assert.notEqual(helped.control(0).value, 3, 'Offline sliders still reject pilot edits');
helped.set(1, helped.control(1).min);
assert.notEqual(helped.control(0).value, 0, 'Helper-set offline values survive evaluation');
const gated = messyPoint8();
gated.commit();
gated.assist(50);
assert.equal(gated.control(0).value, 0, 'Degraded tiers never touch offline sliders');
assert.equal(gated.control(2).value, 0, 'Degraded tiers never touch offline sliders');

console.log('Courier mission: scoring, availability, assist tiers, redo and completion passed.');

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
console.log(`Courier balance: feedback-only coordinate player averaged ${average.toFixed(1)} over 10 routes.`);
