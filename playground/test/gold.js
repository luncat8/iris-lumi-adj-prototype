// owns: gold-run scoring, causality and progression regression tests
// edit for: recovery invariants, one-station redo and record lifecycle

const assert = require('node:assert/strict');
const { playgroundTestLoad } = require('./load.js');
const { goldRunModel } = require('../gold-model.js');
const engine = playgroundTestLoad().goldEngine;
const run = goldRunModel(engine);
const out = {};
const score = k => ({ ...run.measure(k, out) });
const initial = Array.from(run.session.result);
assert.equal(run.station, 0);
assert.equal(run.canBack(), false);
run.advance(); assert.equal(run.station, 0, 'Unwashed station cannot advance');
const baseline = score(1).grams;
const entryHere = run.entryCatch[0], entryNext = run.entryCatch[1];
assert.equal(entryHere, score(0).grams);
assert.equal(entryNext, baseline);
assert.equal(run.canUndo, false);
run.set(1, 8);
assert.notEqual(score(1).grams, baseline, 'Forecast must respond to upstream settings');
assert.equal(run.entryCatch[0], entryHere, 'Entry comparison remains fixed during a trial');
assert.equal(run.entryCatch[1], entryNext);
assert.equal(run.canUndo, true);
run.undo();
assert.equal(run.canUndo, false);
assert.deepEqual(Array.from(run.session.result), initial, 'Undo restores the previous single setting');
run.set(1, 8);
assert.equal(run.session.controls[4].value, 0, 'Lookahead does not secretly tune the next station');
run.restore();
assert.deepEqual(Array.from(run.session.result), initial);
run.set(0, NaN); run.set(9, 2);
assert.deepEqual(Array.from(run.session.result), initial);
run.wash();
const firstCatch = run.total();
run.wash(); assert.equal(run.total(), firstCatch, 'Washing does not duplicate gold');
run.advance(); assert.equal(run.station, 1);
const past = Array.from(run.session.result.slice(0, 6));
run.set(0, 9);
assert.deepEqual(Array.from(run.session.result.slice(0, 6)), past, 'Later tools do not change earlier catches');
run.wash(); assert.ok(run.total() > firstCatch);
run.undo();
assert.equal(run.records[1], -1, 'Undo reopens a washed catch');
assert.equal(run.control(0).value, 0);
run.set(0, 9); run.wash();
run.set(0, 8);
assert.equal(run.records[1], -1, 'Editing invalidates recorded catch');
assert.equal(run.records[0], firstCatch);
run.back(); assert.equal(run.station, 0);
assert.equal(run.canUndo, false, 'Undo does not cross station boundaries');
assert.equal(run.entryCatch[0], score(0).grams, 'Return takes a new entry baseline');
assert.equal(run.total(), 0, 'Return clears both catches');
assert.equal(run.canBack(), false);
run.back(); assert.equal(run.station, 0);
run.wash(); run.advance(); run.wash(); run.advance();
assert.equal(run.station, 2);
run.back(); assert.equal(run.station, 1);
run.back(); assert.equal(run.station, 1, 'Only one station behind the frontier can be reopened');
assert.equal(run.records[0], firstCatch);
run.restart();
assert.deepEqual(Array.from(run.session.result), initial);
assert.equal(run.total(), 0);
assert.equal(run.station, 0);
for (let k = 0; k < run.count; k++) {
	for (let type = 0; type < 3; type++) run.set(type, run.control(type).solution);
	assert.ok(Math.abs(score(k).grams - 10) < 1e-10, 'Witness settings recover all gold locally');
	run.wash(); run.advance();
}
assert.equal(run.finished, true);
assert.ok(Math.abs(run.total() - 80) < 1e-10);
run.wash(); run.advance(); run.set(0, 0);
assert.equal(run.finished, true, 'Completed run cannot be accidentally edited');
run.back();
assert.equal(run.finished, false);
assert.equal(run.station, 6);
assert.equal(run.records[6], -1); assert.equal(run.records[7], -1);
assert.ok(Math.abs(run.total() - 60) < 1e-10);
run.restart(12345);
assert.equal(run.seed, 12345);
assert.notDeepEqual(Array.from(run.session.result), initial);
function localPlay(seed, mask) {
	const trial = goldRunModel(engine, seed);
	const reading = {};
	for (let k = 0; k < trial.count; k++) {
		for (let pass = 0; pass < 8; pass++) for (let type = 0; type < 3; type++) {
			if (!(mask & (1 << type))) continue;
			const c = trial.control(type);
			let best = c.value, grams = trial.measure(k, reading).grams;
			for (let value = c.min; value <= c.max; value += c.step) {
				trial.set(type, value);
				const catchGrams = trial.measure(k, reading).grams;
				if (catchGrams <= grams + 1e-9) continue;
				grams = catchGrams; best = value;
			}
			trial.set(type, best);
		}
		trial.wash(); trial.advance();
	}
	return trial.total() / 80 * 100;
}
const seeds = [20261205, 12345, 42, 731, 1, 2, 3, 4, 5, 6];
const means = [1, 3, 7].map(mask => seeds.reduce((sum, seed) => sum + localPlay(seed, mask), 0) / seeds.length);
assert.ok(means[0] < 40, 'Gate-only play must not nearly solve the river');
assert.ok(means[1] < 65, 'Flow must not make baffles redundant');
assert.ok(means[2] > 85, 'All tools must still give a local feedback-only player a viable run');
assert.ok(means[2] - means[1] > 25, 'Baffles must have a substantial measured benefit');
assert.ok(localPlay(20261205, 7) > 85, 'Default river must be locally playable without reading the witness');
console.log(`gold_balance_pass=1 seeds=${seeds.length} gate_pct=${means[0].toFixed(1)} gate_flow_pct=${means[1].toFixed(1)} all_pct=${means[2].toFixed(1)}`);
console.log('gold_model_pass=1 lookahead=1 causality=1 record_invalidation=1 local_redo=1 completion=1 witness_grams=80');
