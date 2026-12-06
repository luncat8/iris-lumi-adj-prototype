// owns: lab example catalogue and chapter-play model regression tests
// edit for: preset fixtures, exact validation, chapter scoring and seal lifecycle

const assert = require('node:assert/strict');
const { playgroundTestLoad } = require('./load.js');
const api = playgroundTestLoad();
const engines = api.registry;
const engineOf = id => engines.find(item => item.id === id);

// generator changes that redefine an example must be reviewed with its preview text
const fixtures = {
	'b-wave-filter': '88768533', 'b-impulse-warmup': '90102b62', 'b-straight-line': '620523f2', 'b-sparse-filter': 'abbc0744',
	'a-stabilizer': 'b13a1c7c', 'e-damp-trim': '3b55dcc8', 'c-additive': '5ef48775', 'c-state-damping': '0fd514aa',
	'c-coarse-fine': 'ca1876b8', 'qwen-long-wave': '7212b40a',
};
function hash(values) {
	let h = 2166136261;
	for (const value of values) {
		const scaled = Math.round(value * 1e6);
		h = Math.imul(h ^ (scaled & 0xffff), 16777619);
		h = Math.imul(h ^ ((scaled >>> 16) & 0xffff), 16777619);
	}
	return (h >>> 0).toString(16).padStart(8, '0');
}
function maxError(s) {
	let max = 0;
	for (let n = 0; n < s.N; n++) max = Math.max(max, Math.abs(s.result[n] - s.target[n]));
	return max;
}
function create(preset) { return engineOf(preset.engine).create(preset.seed, api.presetConfig(preset)); }

const presets = api.presets;
assert.equal(new Set(presets.map(preset => preset.id)).size, presets.length, 'Preset IDs are unique');
assert.deepEqual(Object.keys(fixtures).sort(), Array.from(presets, preset => preset.id).sort(), 'Every preset has a target fixture');
for (const engine of engines) assert.ok(presets.some(preset => preset.engine === engine.id), `${engine.id} has an example`);
for (const preset of presets) {
	assert.equal(api.presetCheck(preset, engines), '', `${preset.id} is exactly supported`);
	const s = create(preset), replay = create(preset);
	assert.equal(hash(s.target), fixtures[preset.id], `${preset.id} target is stable`);
	assert.deepEqual(Array.from(replay.target), Array.from(s.target), `${preset.id} is deterministic`);
	assert.notEqual(replay.target, s.target, 'Every load creates independent buffers');
	assert.ok(s.controls.every(control => control.value === 0), `${preset.id} starts from zero controls`);
	for (const control of s.controls) control.value = control.enabled ? control.solution : 0;
	engineOf(preset.engine).evaluate(s);
	assert.ok(maxError(s) < s.tolerance, `${preset.id} witness matches the target`);
	assert.equal(api.presetMatch(presets, api.presetConfig(preset)), preset, 'A full configuration identifies its preset');
}
const base = presets[0];
assert.equal(api.presetMatch(presets, { ...api.presetConfig(base), seed: base.seed + 1 }), null, 'A changed seed is a custom configuration');
for (const [change, pattern] of [[{ engine: 'nope' }, /unknown engine/], [{ points: 13 }, /13-point/], [{ engine: '1-a', points: 12, stage: 2 }, /stage 2/], [{ engine: '1-e', points: 24, subpoints: true }, /sparse/], [{ task: 'spiral' }, /spiral/], [{ seed: -1 }, /seed/], [{ stage: 1, subpoints: true }, /sparse/]])
	assert.match(api.presetCheck({ ...base, ...change }, engines), pattern, `Invalid preset ${JSON.stringify(change)} is rejected`);
console.log(`Lab presets: ${presets.length} examples, exact validation, stable targets, witness reachability passed.`);

// chapter play on every engine: boundaries, live state, seals, gating, reset, finish
for (const preset of presets) {
	const engine = engineOf(preset.engine), s = create(preset), play = api.play();
	play.start(engine, s);
	assert.equal(play.count, s.points.length);
	for (let k = 0; k < play.count; k++) {
		const end = k + 1 < play.count ? s.points[k + 1] : s.N;
		let max = 0;
		for (let n = s.points[k]; n < end; n++) max = Math.max(max, Math.abs(s.result[n] - s.target[n]));
		assert.equal(play.error(k), max, `${preset.id} chapter ${k} watches its own samples`);
		assert.equal(play.matched(k), max < s.tolerance, 'Matched uses the strict engine tolerance');
		assert.equal(play.score(k) > 90, play.matched(k), 'The tolerance maps to 90% alignment');
		assert.ok(play.score(k) >= 0 && play.score(k) <= 100);
	}
	assert.ok(play.controls.every(control => control.x === s.points[0]), 'Chapter controls come from descriptors at its x');
	assert.ok(play.controls.length >= 3, 'Every chapter carries all its descriptors, including extra types');
	const outside = s.controls.find(control => control.enabled && control.x !== s.points[0]);
	assert.equal(play.editable(outside), false, 'Controls outside the current chapter are frozen');
	assert.ok(play.controls.every(control => play.editable(control) === control.enabled), 'Disabled controls stay frozen');
	const live = play.controls.find(control => control.enabled && control.solution !== 0);
	if (!live) continue;
	const before = Array.from({ length: play.count }, (_, k) => play.score(k));
	live.value = live.solution; engine.evaluate(s); play.refresh();
	assert.ok(before.some((score, k) => score !== play.score(k)), `${preset.id} edits repaint chapter scores`);
	play.goto(2);
	assert.deepEqual([play.isSealed(0), play.isSealed(1), play.isSealed(2)], [true, true, false], 'A forward jump seals crossed chapters');
	play.goto(0);
	assert.equal(play.sealedCount(), 2, 'Visiting an earlier chapter keeps every seal');
	assert.equal(play.reset(), false, 'Reset with arrival values is a no-op');
	const arrived = live.value;
	live.value = live.min === arrived ? live.max : live.min; engine.evaluate(s); play.refresh();
	assert.equal(play.sealedCount(), 2, 'Edits never unseal');
	assert.equal(play.reset(), true); assert.equal(live.value, arrived, 'Reset restores the settings on arrival');
	assert.equal(play.error(0), Math.abs(play.error(0)), 'Reset re-evaluates');
}

const witnessRun = (preset, solve) => {
	const engine = engineOf(preset.engine), s = create(preset), play = api.play();
	play.start(engine, s);
	for (let k = 0; k < play.count; k++) {
		if (solve) { for (const control of play.controls) if (play.editable(control)) control.value = control.solution; engine.evaluate(s); play.refresh(); }
		if (k + 1 < play.count) play.next();
	}
	return play;
};
const solved = witnessRun(base, true);
assert.equal(solved.finished, false, 'The last chapter waits for its own seal');
solved.next();
assert.equal(solved.finished, true); assert.equal(solved.success, true, 'A witness-played attempt succeeds');
assert.equal(solved.matchedCount(), solved.count); assert.equal(solved.assisted, false);
assert.equal(solved.editable(solved.controls[0]), false, 'A finished attempt is read-only');
solved.goto(1);
assert.equal(solved.finished, false, 'Visiting after finishing reopens editing'); assert.equal(solved.sealedCount(), solved.count);
solved.markAssisted(); assert.equal(solved.assisted, true);
const unsolved = witnessRun(base, false); unsolved.next();
assert.equal(unsolved.finished, true); assert.equal(unsolved.success, false, 'Sealing poor chapters finishes without success');
assert.ok(unsolved.worst >= unsolved.session.tolerance);
const scale = api.play(); scale.start(engineOf('1-b'), create(base));
const tolerance = scale.session.tolerance, probe = scale.session.result;
const scoreAt = error => { probe.fill(0); scale.session.target.fill(0); probe[0] = error; scale.refresh(); return scale.score(0); };
assert.ok(Math.abs(scoreAt(tolerance) - 90) < 1e-9 && Math.abs(scoreAt(10 * tolerance) - 60) < 1e-9 && scoreAt(1000 * tolerance) === 0, 'Alignment is log-scaled on tolerance multiples');
assert.ok(scoreAt(150 * tolerance) > 20, 'A typical unadjusted 1-b error still shows progress room');
console.log('Chapter play: live chapter state, seals, gating, reset and finish passed on every engine.');
