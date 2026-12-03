// owns: native/adapted equivalence, deterministic availability and fitting contract tests
// edit for: numerical invariants, proof-status and mask regression cases

const assert = require('node:assert/strict');
const { playgroundTestLoad } = require('./load.js');
const api = playgroundTestLoad();
const engine = api.engine;
let sessions = 0, fits = 0, maximumFitMs = 0, maximumGenerationMs = 0;
const options = { points: 12, stage: 3, task: 'curve', subpoints: false };
const values = data => Array.from(data);
const close = (a, b, tolerance = 1e-10) => {
	assert.equal(a.length, b.length);
	for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < tolerance, `sample=${i} a=${a[i]} b=${b[i]}`);
};
const snapshot = s => JSON.stringify({ base: values(s.base), target: values(s.target), controls: s.controls });
function create(seed, config) {
	const start = performance.now();
	const s = engine.create(seed, config);
	maximumGenerationMs = Math.max(maximumGenerationMs, performance.now() - start);
	sessions++;
	return s;
}
function witness(s) {
	for (const control of s.controls) {
		assert.ok(control.enabled || control.solution === 0);
		control.value = control.solution;
	}
	engine.evaluate(s);
	close(s.result, s.target);
}
function validate(s, mask = 7) {
	for (const control of s.controls) {
		assert.ok(Number.isFinite(control.value));
		assert.ok(control.value >= control.min && control.value <= control.max);
		assert.equal((control.value - control.min) % control.step, 0);
		if (!control.enabled || !(mask & (1 << control.type))) assert.equal(control.value, 0);
	}
	for (let n = 0; n < s.N; n++) {
		assert.ok(Number.isFinite(s.result[n]));
		assert.ok(Math.abs(s.result[n] - s.base[n] - s.influence[0][n] - s.influence[1][n] - s.influence[2][n]) < 1e-9);
	}
}

async function run() {
	for (const points of [8, 12, 16, 24]) for (const stage of [1, 2, 3]) for (const subpoints of [false, true]) for (const seed of [0, 19, 20261203, 4294967295]) {
		const config = { ...options, points, stage, subpoints };
		const s = create(seed, config);
		const replay = create(seed, config);
		assert.equal(snapshot(s), snapshot(replay));
		validate(s);
		if (stage === 3 && subpoints) assert.equal(s.controls.filter(c => c.type === 2 && c.enabled).length, Math.max(1, Math.round(points * 0.3)));
		if (!subpoints) {
			const native = api.makeLevel(seed, points, stage, 'curve');
			close(s.base, native.base); close(s.target, native.target);
		}
		witness(s);
		const line = create(seed, { ...config, task: 'line' });
		assert.deepEqual(s.controls.map(c => c.solution), line.controls.map(c => c.solution));
		for (let n = 2; n < line.N; n++) assert.ok(Math.abs(line.target[n] - 2 * line.target[n - 1] + line.target[n - 2]) < 1e-10);
		witness(line);
	}
	
	for (const subpoints of [false, true]) for (const stage of [1, 2, 3]) {
		const config = { ...options, points: 8, subpoints, stage };
		const s = create(71, config);
		const targetBefore = values(s.target);
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			for (const control of s.controls) control.value = control.solution;
			const start = performance.now();
			await engine.fit(s, mask, 'auto');
			maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
			fits++;
			engine.evaluate(s); validate(s, mask);
			assert.deepEqual(values(s.target), targetBefore);
			const fitted = s.controls.map(c => c.value);
			for (const control of s.controls) control.value = 0;
			await engine.fit(s, mask, 'auto');
			assert.deepEqual(s.controls.map(c => c.value), fitted);
		}
		await engine.fit(s, 7, 'human'); fits++;
		engine.evaluate(s); validate(s);
		if (!subpoints) {
			const native = api.makeLevel(71, 8, stage, 'curve');
			const params = api.sequentialFit(native.gStar, 8, { a: true, b: stage >= 2, c: stage >= 3 }, 1);
			close(s.result, native.base.map((v, n) => v + api.simulate(params, 8).g[n]));
		}
		for (const control of s.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await engine.fit(s, 7, 'auto');
	}
	
	const mixed = create(3, { ...options, subpoints: true });
	const nativeParams = api.zeroParams(options.points);
	const keys = ['a', 'b', 'c'];
	for (let i = 0; i < mixed.controls.length; i++) {
		const control = mixed.controls[i];
		control.value = control.type === 2 ? i % 10 : i % 19 - 9;
		nativeParams[keys[control.type]][Math.floor(i / 3)] = control.enabled ? control.value : 0;
	}
	engine.evaluate(mixed); validate(mixed);
	const mixedEffect = api.simulate(nativeParams, options.points).g;
	close(mixed.result, mixed.base.map((value, n) => value + mixedEffect[n]));
	for (const type of [0, 1, 2]) {
		const causal = create(3, options);
		causal.controls[1].value = 4;
		engine.evaluate(causal);
		const before = values(causal.result);
		causal.controls.find(control => control.x === 18 && control.type === type).value = 5;
		engine.evaluate(causal);
		for (let n = 0; n < 18; n++) assert.equal(causal.result[n], before[n]);
		assert.ok(causal.result.some((value, n) => n >= 18 && Math.abs(value - before[n]) > 1e-6));
	}
	for (const seed of [1, 19, 20261203]) for (const subpoints of [false, true]) {
		const s = create(seed, { ...options, points: 24, subpoints });
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			const start = performance.now();
			await engine.fit(s, mask, 'auto'); fits++;
			maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
			engine.evaluate(s); validate(s, mask);
		}
	}
	const cooperative = create(19, { ...options, points: 24, subpoints: true });
	const synchronous = create(19, { ...options, points: 24, subpoints: true });
	let yields = 0;
	await engine.fit(cooperative, 7, 'auto', async () => { yields++; });
	await engine.fit(synchronous, 7, 'auto');
	assert.ok(yields >= 24);
	assert.deepEqual(cooperative.controls.map(c => c.value), synchronous.controls.map(c => c.value));
	const rejected = { complete: true, found: null };
	const capped = { complete: false, found: null };
	const found = { complete: true, found: {} };
	assert.equal(api.evidence(rejected, rejected).kind, 'exhaustive');
	assert.equal(api.evidence(rejected, capped).kind, 'witness');
	assert.match(api.evidence(capped, found).detail, /unknown \(search capped\)/);
	assert.match(api.evidence(found, rejected).detail, /solution found/);
	assert.equal(api.evidence(found, rejected).kind, 'witness');
	assert.equal(api.subpoints(1, []).length, 0);
	assert.deepEqual(values(api.subpoints(1, [0, 0, 0])), [0, 0, 0]);
	assert.equal(values(api.subpoints(1, [1])).reduce((a, b) => a + b), 1);
	assert.equal(values(api.subpoints(1, [0, 1, 0, 1])).filter(Boolean).length, 1);
	assert.notEqual(api.colors(0, 0.05), api.colors(0.05, 0.05));
	console.log(`contract_pass=1 sessions=${sessions} fits=${fits} max_generation_ms=${maximumGenerationMs.toFixed(1)} max_fit_ms=${maximumFitMs.toFixed(1)}`);
}

run().catch(error => { console.error(error); process.exitCode = 1; });
