// owns: courier approach scoring, causality, availability and assist regression tests
// edit for: trajectory forecasts, seeded targets, assist tiers and seal lifecycle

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
assert.equal(run.total(), recorded, 'Visiting earlier chapters preserves all seals and scores');
run.restart(); assert.deepEqual(Array.from(run.session.result), initial);
for (let k = 0; k < run.count; k++) {
	for (let type = 0; type < 3; type++) run.set(type, run.control(type).solution);
	assert.ok(Math.abs(score(k) - 100) < 1e-8, 'Seeded witness must reach the safe path');
	run.commit(); run.advance();
}
assert.equal(run.finished, true); assert.ok(Math.abs(run.total() - 800) < 1e-8);
for (let k = 0; k < run.count; k++) assert.equal(run.scores[k], score(k), 'Every sector score is live');
const settled = Array.from(run.session.result);
run.assist(100);
assert.deepEqual(Array.from(run.session.result), settled, 'Assist stands down after completion');
run.back(); assert.equal(run.finished, false); assert.equal(run.sector, 6);
assert.ok(run.sealed[6] && run.sealed[7], 'Visiting a completed route preserves its seals');

// chapter navigation: forward jumps record every sector crossed, backward jumps reopen
run.restart();
run.goto(3);
assert.equal(run.sector, 3);
assert.deepEqual(Array.from(run.sealed.slice(0, 4)), [1, 1, 1, 0], 'A forward jump seals every sector it crosses and leaves the destination open');
const jumped = run.total();
run.restart();
for (let k = 0; k < 3; k++) { run.commit(); run.advance(); }
assert.equal(run.sector, 3);
assert.equal(run.total(), jumped, 'A jump seals the same scores as moving one sector at a time');
const beforeVisit = Array.from(run.sealed);
const valuesBeforeVisit = run.session.controls.map(item => item.value);
run.goto(1);
assert.equal(run.sector, 1);
assert.deepEqual(Array.from(run.sealed), beforeVisit, 'Backward navigation preserves every seal');
assert.deepEqual(run.session.controls.map(item => item.value), valuesBeforeVisit, 'Navigation preserves settings');
run.goto(run.sector);
assert.equal(run.sector, 1);
assert.equal(run.sealed[1], 1, 'Opening the current sector seals it');
run.goto(run.count - 1);
assert.equal(run.sector, run.count - 1);
assert.equal(run.sealed[run.count - 1], 0, 'The final sector stays open for tuning');
run.goto(run.sector);
assert.equal(run.finished, true, 'Sealing the final sector completes the mission');
run.goto(0);
assert.equal(run.finished, false, 'Opening an earlier point after completion reopens the approach');
assert.ok(run.sealed.every(flag => flag), 'Completed seals survive navigation');
const beforeEdit = Array.from(run.scores);
run.set(0, run.control(0).value === 9 ? 8 : 9);
assert.ok(run.sealed.every(flag => flag), 'An edit never clears seals');
assert.notDeepEqual(Array.from(run.scores), beforeEdit, 'An upstream edit repaints downstream scores');
for (let k = 0; k < run.count; k++) assert.equal(run.scores[k], score(k), 'Scores follow the edit live');
assert.equal(run.total(), Array.from(run.scores).reduce((sum, value) => sum + value, 0), 'The mission total uses live scores');
run.goto(run.count - 1); run.goto(run.count - 1);
assert.equal(run.finished, true, 'An edited route completes again without re-sealing every sector');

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
for (let k = 0; k < run.count; k++) {
	assert.equal(run.session.availability[k * 4 + 1], k >= 1 ? matrix[k * 4 + 1] : 0, 'Trim opens from point 2 on');
	assert.equal(run.session.availability[k * 4 + 2], k >= 3 ? matrix[k * 4 + 2] : 0, 'Damper opens from point 4 on');
	assert.ok(run.session.availability[k * 4] || run.session.availability[k * 4 + 1], 'Every point offers the pulse or the trim');
}
assert.ok(matrix.filter((value, i) => i % 4 === 1 && value).length >= 4, 'The route offers the drift trim widely');
assert.ok(matrix.filter((value, i) => i % 4 === 2 && value).length >= 3, 'The route offers the damper widely');

// minigame assist: availability gate, then the 90% and 100% tiers at the first minigame point
run.restart();
const idle = Array.from(run.session.result);
run.assist(90);
assert.deepEqual(Array.from(run.session.result), idle, 'Without the minigame the assist never runs');
assert.equal(run.minigame[0], 0, 'A blocked assist records no result');
let game = 0;
while (game < run.count && !run.session.availability[game * 4 + 3]) game++;
assert.ok(game > 0 && game < run.count, 'This route opens the minigame somewhere past point 1');
for (let k = 0; k < game; k++) {
	for (let type = 0; type < 3; type++) if (run.available(type)) run.set(type, run.control(type).solution);
	run.commit(); run.advance();
}
run.commit();
const arrival = run.arrival[0];
run.assist(90);
assert.ok(score(game) > arrival, '90% improves the current sector');
assert.equal(run.scores[game], score(game), 'Assist refreshes live scores');
assert.equal(run.sealed[game], 1, 'Assist keeps the seal of the sector it edited');
run.assist(100);
assert.ok(score(game - 1) > 99 && score(game) > 99, '100% solves previous and current together');
assert.ok(run.scores[game - 1] > 99 && run.sealed[game - 1], '100% repaints the previous sector without unsealing it');

// degraded tiers at a mixed-tool point: scope, precision scaling and the arrival floor
function walkTo(k) {
	const trial = vm.runInContext('flightMission(flightScenario())', context);
	for (let j = 0; j < k; j++) {
		for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
		trial.commit(); trial.advance();
	}
	return trial;
}
let spot = -1;
for (let k = 3; k < run.count && spot < 0; k++)
	if (run.session.availability[k * 4 + 3] && !run.session.availability[k * 4 + 1] && run.session.availability[k * 4 + 2] && run.session.availability[k * 4]) spot = k;
assert.ok(spot > 0, 'This route has a mixed-tool point with the minigame, damper and pulse online and trim offline');
const partial = walkTo(spot), fuller = walkTo(spot);
assert.equal(partial.sector, spot);
assert.equal(partial.available(3), true, 'The minigame is open there');
assert.equal(partial.available(1), false, 'This route keeps trim offline at that point');
assert.equal(partial.available(2), true, 'This route keeps the damper online at that point');
const start = partial.arrival[0];
partial.commit(); fuller.commit();
partial.assist(40);
fuller.assist(80);
assert.ok(fuller.reading(spot, reading).score >= partial.reading(spot, reading).score - 1e-9, 'A better minigame result never helps less');
assert.ok(fuller.reading(spot, reading).score >= start - 1e-9, 'Degraded assist never scores below where it started');
assert.ok(fuller.reading(spot, reading).score >= fuller.arrival[0] - 1e-9, 'Degraded assist never lands below arrival');
assert.equal(fuller.control(0).value, 0, 'Degraded assist leaves the pulse alone');
assert.equal(partial.minigame[spot], 40, 'Slider result is stored per point');
assert.equal(fuller.minigame[spot], 80);
const sunk = walkTo(spot);
sunk.commit(); sunk.set(0, 9);
assert.ok(sunk.reading(spot, reading).score < sunk.arrival[0], 'A bad pulse drops the sector below arrival');
sunk.assist(50);
assert.ok(sunk.reading(spot, reading).score >= sunk.arrival[0] - 1e-9, 'Degraded assist restores at least the arrival score');
const skipped = walkTo(spot);
skipped.commit(); const kept = skipped.scores[spot];
skipped.assist(0);
assert.equal(skipped.scores[spot], kept, 'A skipped minigame changes nothing');
assert.ok(skipped.reading(spot, reading).score >= skipped.arrival[0] - 1e-9);

// helper access: full tiers fly offline tools, degraded tiers never touch them. The
// fixture is a point whose pulse rolled offline right after a trim seal, so flipping
// that trim sends wave mess into it - only the helper can fly the offline pulse there.
function findHelperSpot() {
	for (let seed = 1; seed <= 40; seed++) {
		const probe = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context);
		for (let k = 2; k < probe.count; k++)
			if (!probe.session.availability[k * 4] && probe.session.availability[k * 4 + 3] && probe.session.availability[(k - 1) * 4 + 1]) return { seed, k };
	}
	return null;
}
const helperSpot = findHelperSpot();
assert.ok(helperSpot, 'Some route must pair an offline pulse with the minigame behind a trim seal');
function messyRoute(seed, k) {
	const trial = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context);
	for (let j = 0; j < k - 1; j++) {
		for (let type = 0; type < 3; type++) if (trial.available(type)) trial.set(type, trial.control(type).solution);
		trial.commit(); trial.advance();
	}
	trial.set(1, trial.control(1).value > 0 ? trial.control(1).min : trial.control(1).max);
	trial.commit(); trial.advance();
	return trial;
}
const helped = messyRoute(helperSpot.seed, helperSpot.k);
helped.commit();
const drifted = helped.reading(helperSpot.k, reading).score;
helped.assist(90);
assert.ok(helped.reading(helperSpot.k, reading).score > drifted, 'A full tier improves the sector it assists');
assert.notEqual(helped.control(0).value, 0, 'The full tier flies the offline pulse');
assert.ok(helped.sealed[helperSpot.k - 1], 'The 90% tier keeps the previous seal');
helped.set(0, 3);
assert.notEqual(helped.control(0).value, 3, 'Offline sliders still reject pilot edits');
helped.set(1, helped.control(1).min);
assert.notEqual(helped.control(0).value, 0, 'Helper-set offline values survive evaluation');
const gated = messyRoute(helperSpot.seed, helperSpot.k);
gated.commit();
gated.assist(50);
assert.equal(gated.control(0).value, 0, 'Degraded tiers never touch offline sliders');

console.log('Courier mission: scoring, availability, assist tiers, redo and completion passed.');

// correctability: every route must absorb a typical upstream seal slip at the next point
// with the tools it offers (the generated gate promises this), and no single move may
// turn a damaged arrival into a win - the trend offset a trim leaves behind is the one
// permanent scar, so the doubled trim slip only has to be answered, not erased
function tuneSector(trial, passes = 3) {
	const out = {};
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (let type = 0; type < 3; type++) {
			const control = trial.control(type);
			let best = control.value, bestScore = trial.reading(trial.sector, out).score;
			for (let value = control.min; value <= control.max; value++) {
				trial.set(type, value);
				const result = trial.reading(trial.sector, out).score;
				if (result > bestScore + 1e-9) { best = value; bestScore = result; moved = true; }
			}
			trial.set(type, best);
		}
		if (!moved) break;
	}
	return trial.reading(trial.sector, out).score;
}
const polish = vm.runInContext('flightPolish', context);
const playground1b = vm.runInContext('playground1b', context);
const winTolerance = vm.runInContext('CFG.TOL', context);
const slipSweep = [[0, 3, 55], [1, 1, 55], [1, 2, 0], [2, 3, 55]];
const maxError = (session, k) => {
	const start = session.points[k], end = k + 1 < session.points.length ? session.points[k + 1] : session.N;
	let max = 0;
	for (let n = start; n < end; n++) max = Math.max(max, Math.abs(session.result[n] - session.target[n]));
	return max;
};
let sweeps = 0;
for (let seed = 1; seed <= 6; seed++) {
	const trial = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context), session = trial.session;
	for (let k = 1; k < trial.count; k++) {
		for (let j = 0; j < k; j++) for (let type = 0; type < 3; type++) {
			const item = session.controls[j * 3 + type];
			item.value = session.availability[j * 4 + type] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		const kept = [0, 1, 2].map(type => session.controls[k * 3 + type].value);
		for (const [type, span, floor] of slipSweep) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = Math.max(item.min, Math.min(item.max, item.value + sign * d));
				if (shifted === item.value) continue;
				item.value = shifted; playground1b.evaluate(session);
				const arrival = trial.reading(k, reading).score;
				const recovered = polish(session, k, 6);
				if (floor > 0) assert.ok(recovered >= floor, `seed ${seed} sector ${k}: a ${['pulse', 'trim', 'damper'][type]} slip of ${d} must recover to ${floor}, got ${recovered.toFixed(1)}`);
				else assert.ok(recovered >= arrival + 15, `seed ${seed} sector ${k}: a doubled trim slip must still be answered (${recovered.toFixed(1)} vs arrival ${arrival.toFixed(1)})`);
				// one move must never win a badly damaged sector: pre-tune it to the witness,
				// then sweep each offered tool alone. The bar is 5x the win tolerance because
				// a barely-off sector is tuning, not loss - measured one-move repairs only
				// exist under 3x tolerance, and real loss keeps 2.6x tolerance after one move
				for (let t = 0; t < 3; t++) {
					const tool = session.controls[k * 3 + t];
					tool.value = session.availability[k * 4 + t] ? tool.solution : 0;
				}
				playground1b.evaluate(session);
				const damage = maxError(session, k);
				if (damage >= 5 * winTolerance) {
					let bestError = Infinity;
					for (let t = 0; t < 3; t++) {
						if (!session.availability[k * 4 + t]) continue;
						const tool = session.controls[k * 3 + t], hold = tool.value;
						for (let value = tool.min; value <= tool.max; value++) {
							tool.value = value; playground1b.evaluate(session);
							bestError = Math.min(bestError, maxError(session, k));
						}
						tool.value = hold; playground1b.evaluate(session);
					}
					assert.ok(bestError >= winTolerance || bestError < 1e-9, `seed ${seed} sector ${k}: one move must not nearly win a damaged arrival (best max error ${bestError.toFixed(4)})`);
				}
				sweeps++;
				item.value = session.availability[(k - 1) * 4 + type] ? item.solution : 0;
				for (let t = 0; t < 3; t++) session.controls[k * 3 + t].value = kept[t];
				playground1b.evaluate(session);
			}
		}
	}
}
console.log(`Courier correctability: ${sweeps} slip cases recover and resist one-move wins.`);

// a fumbling player: about half the seals slip by a step or two. The run must stay
// alive, and reopening the sectors in order - the game's own revise mechanic - must
// still deliver it, so a bad stretch never writes off the mission.
let fumbledAverage = 0, revisedAverage = 0;
for (let seed = 1; seed <= 10; seed++) {
	const trial = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context);
	const fumbleRng = vm.runInContext('mulberry32', context)(20261206 + seed);
	for (let k = 0; k < trial.count; k++) {
		tuneSector(trial);
		const offered = [0, 1, 2].filter(type => trial.available(type));
		if (offered.length && fumbleRng() < .5) {
			const type = offered[Math.floor(fumbleRng() * offered.length)];
			const item = trial.control(type);
			trial.set(type, item.value + (fumbleRng() < .5 ? 1 : -1) * (1 + Math.floor(fumbleRng() * 2)));
		}
		trial.commit(); trial.advance();
	}
	fumbledAverage += trial.total() / trial.count / 10;
	for (let k = 0; k < trial.count; k++) { trial.goto(k); tuneSector(trial); }
	trial.goto(trial.count - 1);
	assert.equal(trial.finished, true);
	revisedAverage += trial.total() / trial.count / 10;
}
assert.ok(fumbledAverage >= 68, `A fumbled route must stay recoverable, got ${fumbledAverage.toFixed(1)}`);
assert.ok(revisedAverage >= 85, `A revise pass over fumbled routes must still deliver, got ${revisedAverage.toFixed(1)}`);
console.log(`Courier balance: fumbled routes average ${fumbledAverage.toFixed(1)}; a revise pass delivers ${revisedAverage.toFixed(1)}.`);

let average = 0;
for (let seed = 1; seed <= 10; seed++) {
	const trial = vm.runInContext(`flightMission(flightScenario(), ${seed})`, context);
	for (let k = 0; k < trial.count; k++) { tuneSector(trial); trial.commit(); trial.advance(); }
	average += trial.total() / trial.count / 10;
}
assert.ok(average > 85, `Feedback-only player average ${average} should reach the mission goal`);
console.log(`Courier balance: feedback-only coordinate player averaged ${average.toFixed(1)} over 10 routes.`);
