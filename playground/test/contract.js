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
function create(seed, config, source = engine) {
	const start = performance.now();
	const s = source.create(seed, config);
	maximumGenerationMs = Math.max(maximumGenerationMs, performance.now() - start);
	sessions++;
	return s;
}
function witness(s, tolerance = 1e-10, source = engine) {
	for (const control of s.controls) {
		assert.ok(control.enabled || control.solution === 0);
		control.value = control.solution;
	}
	source.evaluate(s);
	close(s.result, s.target, tolerance);
}
function validate(s, mask = 7) {
	for (const control of s.controls) {
		assert.ok(Number.isFinite(control.value));
		assert.ok(control.value >= control.min && control.value <= control.max);
		const units = (control.value - control.min) / control.step;
		assert.ok(Math.abs(units - Math.round(units)) < 1e-6, `stepped ${control.id} units=${units}`);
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
		for (const control of s.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await engine.fit(s, 7, 'auto');
	}
	
	// 1-b human realism: the 3rd control emulates an unguaranteed minigame, so it is
	// solved to exact on most but not all enabled 3rd controls across seeds.
	{
		let thirdExact = 0, thirdTotal = 0;
		for (let seed = 1; seed <= 16; seed++) {
			const hs = create(seed, { points: 12, stage: 3, task: 'curve', subpoints: false });
			await engine.fit(hs, 7, 'human'); engine.evaluate(hs); validate(hs);
			for (const c of hs.controls) if (c.type === 2 && c.enabled) {
				thirdTotal++;
				if (Math.abs(c.value - c.solution) < 1e-9) thirdExact++;
			}
		}
		assert.ok(thirdExact > 0, '1-b human must sometimes solve the 3rd control exactly (minigame win)');
		assert.ok(thirdExact < thirdTotal, '1-b human must not solve the 3rd control to 100% (minigame miss)');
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

	const oneA = api.engines['1-a'];
	assert.equal(JSON.stringify(oneA.capabilities), JSON.stringify({ stages: false, tasks: ['curve'], pointCounts: [12], subpoints: true, human: true }));
	const evidenceA = api.oneAEvidence({ only1: { bestMaxAbs: 5.5 }, only12: { bestMaxAbs: 6.2 }, only13: { bestMaxAbs: 5.1 }, degraded: false });
	assert.equal(evidenceA.kind, 'witness');
	assert.match(evidenceA.detail, /1st alone.*→ rejected/);
	assert.match(evidenceA.detail, /1st\+3rd.*→ rejected heuristically, not exhaustive/);
	assert.match(api.oneAEvidence({ only1: { bestMaxAbs: 3.9 }, only12: { bestMaxAbs: 6.2 }, only13: { bestMaxAbs: 3.8 }, degraded: true }).detail, /not rejected/);
	assert.match(api.oneAEvidence({ only1: { bestMaxAbs: 3.9 }, only12: { bestMaxAbs: 6.2 }, only13: { bestMaxAbs: 3.8 }, degraded: true }).detail, /gate unmet/);
	for (const subpoints of [false, true]) for (const seed of [0, 19, 20261203, 4294967295]) {
		const config = { points: 12, stage: 3, task: 'curve', subpoints };
		const s = create(seed, config, oneA);
		assert.equal(snapshot(s), snapshot(oneA.create(seed, config)));
		validate(s);
		const puzzle = api.puzzle(seed);
		close(s.base, puzzle.initial);
		if (!subpoints) for (let n = 0; n < s.N; n++) assert.ok(Math.abs(s.target[n] - puzzle.target[n]) <= 5.1e-4, `target rounding ${n}`);
		const sparseCount = s.controls.filter(control => control.type === 2 && control.enabled).length;
		assert.equal(sparseCount, subpoints ? Math.max(1, Math.round(12 * 0.3)) : 12);
		const masked = { v1: Array.from(puzzle.solution.v1), v2: Array.from(puzzle.solution.v2), s: Array.from(puzzle.solution.s) };
		for (let k = 0; k < 12; k++) if (!s.controls[k * 3 + 2].enabled) masked.s[k] = 0;
		close(s.target, api.oneAEvaluate(masked, Array.from(puzzle.initial)).result.map(api.oneAClean), 1e-9);
		witness(s, 5.1e-4, oneA);
		assert.equal(s.evidence.kind, 'witness');
		if (!subpoints) assert.match(s.evidence.detail, /rejected/);
	}
	for (const subpoints of [false, true]) {
		const s = create(71, { points: 12, stage: 3, task: 'curve', subpoints }, oneA);
		const targetBefore = values(s.target);
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			for (const control of s.controls) control.value = control.solution;
			const start = performance.now();
			await oneA.fit(s, mask, 'auto');
			maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
			fits++;
			oneA.evaluate(s); validate(s, mask);
			assert.deepEqual(values(s.target), targetBefore);
			const fitted = s.controls.map(c => c.value);
			for (const control of s.controls) control.value = 0;
			await oneA.fit(s, mask, 'auto');
			assert.deepEqual(s.controls.map(c => c.value), fitted);
		}
		await oneA.fit(s, 7, 'human'); fits++;
		oneA.evaluate(s); validate(s);
		for (const control of s.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await oneA.fit(s, 7, 'auto');
	}
	const causalA = create(3, { points: 12, stage: 3, task: 'curve', subpoints: false }, oneA);
	causalA.controls[1].value = 2.5;
	oneA.evaluate(causalA);
	const beforeA = values(causalA.result);
	causalA.controls.find(control => control.x === 5 && control.type === 0).value = 3.5;
	oneA.evaluate(causalA);
	for (let n = 0; n < 5; n++) assert.equal(causalA.result[n], beforeA[n]);
	assert.ok(causalA.result.some((value, n) => n >= 5 && Math.abs(value - beforeA[n]) > 1e-6));
	const cooperativeA = create(19, { points: 12, stage: 3, task: 'curve', subpoints: true }, oneA);
	const synchronousA = create(19, { points: 12, stage: 3, task: 'curve', subpoints: true }, oneA);
	let yieldsA = 0;
	await oneA.fit(cooperativeA, 7, 'auto', async () => { yieldsA++; });
	await oneA.fit(synchronousA, 7, 'auto');
	assert.ok(yieldsA >= 12);
	assert.deepEqual(cooperativeA.controls.map(c => c.value), synchronousA.controls.map(c => c.value));
	const oneE = api.engines['1-e'];
	assert.equal(JSON.stringify(oneE.capabilities), JSON.stringify({ stages: false, tasks: ['curve'], pointCounts: [24], subpoints: false, human: true }));
	assert.equal(api.oneEEvidence().kind, 'witness');
	assert.match(api.oneEEvidence().detail, /experimental measurements, not certification/);
	for (const seed of [0, 19, 20261203, 4294967295]) {
		const config = { points: 24, stage: 3, task: 'curve', subpoints: false };
		const s = create(seed, config, oneE);
		assert.equal(snapshot(s), snapshot(oneE.create(seed, config)));
		validate(s);
		witness(s, 1e-10, oneE);
		assert.equal(s.evidence.kind, 'witness');
	}
	for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
		const s = create(71, { points: 24, stage: 3, task: 'curve', subpoints: false }, oneE);
		const targetBefore = values(s.target);
		for (const control of s.controls) control.value = control.solution;
		const start = performance.now();
		await oneE.fit(s, mask, 'auto');
		maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
		fits++;
		oneE.evaluate(s); validate(s, mask);
		assert.deepEqual(values(s.target), targetBefore);
		const fitted = s.controls.map(c => c.value);
		for (const control of s.controls) control.value = 0;
		await oneE.fit(s, mask, 'auto');
		assert.deepEqual(s.controls.map(c => c.value), fitted);
	}
	{
		const s = create(71, { points: 24, stage: 3, task: 'curve', subpoints: false }, oneE);
		await oneE.fit(s, 7, 'human'); fits++;
		oneE.evaluate(s); validate(s);
		for (const control of s.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await oneE.fit(s, 7, 'auto');
	}
	{
		const causal = create(3, { points: 24, stage: 3, task: 'curve', subpoints: false }, oneE);
		causal.controls[1].value = 4;
		oneE.evaluate(causal);
		const before = values(causal.result);
		causal.controls.find(control => control.x === 18 && control.type === 0).value = 5;
		oneE.evaluate(causal);
		for (let n = 0; n < 18; n++) assert.equal(causal.result[n], before[n]);
		assert.ok(causal.result.some((value, n) => n >= 18 && Math.abs(value - before[n]) > 1e-6));
	}
	{
		const config = { points: 24, stage: 3, task: 'curve', subpoints: false };
		const cooperative = create(19, config, oneE);
		const synchronous = create(19, config, oneE);
		let yields = 0;
		await oneE.fit(cooperative, 7, 'auto', async () => { yields++; });
		await oneE.fit(synchronous, 7, 'auto');
		assert.ok(yields >= 24);
		assert.deepEqual(cooperative.controls.map(c => c.value), synchronous.controls.map(c => c.value));
	}
	for (const [id, key] of [['1-cA', 'a'], ['1-cB', 'b'], ['1-cC', 'c']]) {
		const engine = api.engines[id];
		const model = api.oneCModels[key];
		assert.equal(JSON.stringify(engine.capabilities), JSON.stringify({ stages: false, tasks: ['curve'], pointCounts: [16], subpoints: true, human: true }));
		assert.equal(api.oneCEvidence().kind, 'witness');
		assert.match(api.oneCEvidence().detail, /not a proof/);
		for (const subpoints of [false, true]) for (const seed of [0, 19, 20261203, 4294967295]) {
			const config = { points: 16, stage: 3, task: 'curve', subpoints };
			const s = create(seed, config, engine);
			assert.equal(snapshot(s), snapshot(engine.create(seed, config)));
			validate(s);
			for (let x = 0; x < 5; x++) assert.equal(s.controls[x * 3 + 1].enabled, false);
			for (let x = 0; x < 9; x++) assert.equal(s.controls[x * 3 + 2].enabled, false);
			const expected = subpoints ? Math.max(1, Math.round(7 * 0.3)) : 7;
			assert.equal(s.controls.filter(control => control.type === 2 && control.enabled).length, expected);
			const generated = api.oneCGenerate(model, new Float64Array(16), seed);
			const masked = { a: Array.from(generated.controls.a), b: Array.from(generated.controls.b), c: Array.from(generated.controls.c) };
			for (let x = 0; x < 16; x++) if (!s.controls[x * 3 + 2].enabled) masked.c[x] = 0;
			close(s.target, model.compute(masked, new Float64Array(16)), 1e-12);
			witness(s, 1e-10, engine);
		}
		const sparse = create(71, { points: 16, stage: 3, task: 'curve', subpoints: true }, engine);
		const targetBefore = values(sparse.target);
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			for (const control of sparse.controls) control.value = control.solution;
			const start = performance.now();
			await engine.fit(sparse, mask, 'auto');
			maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
			fits++;
			engine.evaluate(sparse); validate(sparse, mask);
			assert.deepEqual(values(sparse.target), targetBefore);
			const fitted = sparse.controls.map(c => c.value);
			for (const control of sparse.controls) control.value = 0;
			await engine.fit(sparse, mask, 'auto');
			assert.deepEqual(sparse.controls.map(c => c.value), fitted);
		}
		await engine.fit(sparse, 7, 'human'); fits++;
		engine.evaluate(sparse); validate(sparse);
		for (const control of sparse.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await engine.fit(sparse, 7, 'auto');
		{
			const s = create(3, { points: 16, stage: 3, task: 'curve', subpoints: false }, engine);
			const ctl = { a: new Float64Array(16), b: new Float64Array(16), c: new Float64Array(16) };
			for (let i = 0; i < s.controls.length; i++) {
				const control = s.controls[i];
				control.value = control.enabled ? (i % 7) - 3 : 0;
				ctl['abc'[control.type]][control.x] = control.value;
			}
			engine.evaluate(s); validate(s);
			close(s.result, model.compute(ctl, s.base), 1e-12);
		}
		{
			const causal = create(3, { points: 16, stage: 3, task: 'curve', subpoints: false }, engine);
			causal.controls[1].value = 4;
			engine.evaluate(causal);
			const before = values(causal.result);
			causal.controls.find(control => control.x === 10 && control.type === 0).value = 2;
			engine.evaluate(causal);
			for (let n = 0; n < 10; n++) assert.equal(causal.result[n], before[n]);
			assert.ok(causal.result.some((value, n) => n >= 10 && Math.abs(value - before[n]) > 1e-6));
		}
		{
			const config = { points: 16, stage: 3, task: 'curve', subpoints: false };
			const cooperative = create(19, config, engine);
			const synchronous = create(19, config, engine);
			let yields = 0;
			await engine.fit(cooperative, 7, 'auto', async () => { yields++; });
			await engine.fit(synchronous, 7, 'auto');
			assert.ok(yields >= 16);
			assert.deepEqual(cooperative.controls.map(c => c.value), synchronous.controls.map(c => c.value));
		}
	}
	{
		const qwen = api.engines['qwen'];
		const N = api.oneQwenN;
		const qSample = api.oneQwenGenerate(api.oneQwenMulberry((20261203 ^ 0x1af3e5d7) >>> 0));
		assert.equal(JSON.stringify(qwen.capabilities), JSON.stringify({ stages: false, tasks: ['curve'], pointCounts: [40], subpoints: true, human: true }));
		assert.equal(api.oneQwenEvidence(qSample.tests).kind, 'witness');
		assert.match(api.oneQwenEvidence(qSample.tests).detail, /not a proof of impossibility/);
		const eligibleCount = N - api.oneQwenUnlock3;
		for (const subpoints of [false, true]) for (const seed of [0, 19, 20261203, 4294967295]) {
			const config = { points: 40, stage: 3, task: 'curve', subpoints };
			const s = create(seed, config, qwen);
			assert.equal(snapshot(s), snapshot(qwen.create(seed, config)));
			validate(s);
			const expected = subpoints ? Math.max(1, Math.round(eligibleCount * 0.3)) : eligibleCount;
			assert.equal(s.controls.filter(control => control.type === 2 && control.enabled).length, expected);
			const generated = api.oneQwenGenerate(api.oneQwenMulberry((seed ^ 0x1af3e5d7) >>> 0));
			const masked = { a1: Array.from(generated.a1), a2: Array.from(generated.a2), a3: Array.from(generated.a3) };
			for (let k = 0; k < N; k++) if (!s.controls[k * 3 + 2].enabled) masked.a3[k] = 0;
			close(s.target, api.oneQwenCompute(masked.a1, masked.a2, masked.a3, generated.base), 1e-12);
			witness(s, 1e-10, qwen);
			assert.equal(s.evidence.kind, 'witness');
			assert.match(s.evidence.detail, /maxErr 0 by construction/);
		}
		const sparse = create(71, { points: 40, stage: 3, task: 'curve', subpoints: true }, qwen);
		const targetBefore = values(sparse.target);
		for (const mask of [1, 2, 4, 3, 5, 6, 7]) {
			for (const control of sparse.controls) control.value = control.solution;
			const start = performance.now();
			await qwen.fit(sparse, mask, 'auto');
			maximumFitMs = Math.max(maximumFitMs, performance.now() - start);
			fits++;
			qwen.evaluate(sparse); validate(sparse, mask);
			assert.deepEqual(values(sparse.target), targetBefore);
			const fitted = sparse.controls.map(c => c.value);
			for (const control of sparse.controls) control.value = 0;
			await qwen.fit(sparse, mask, 'auto');
			assert.deepEqual(sparse.controls.map(c => c.value), fitted);
		}
		await qwen.fit(sparse, 7, 'human'); fits++;
		qwen.evaluate(sparse); validate(sparse);
		for (const control of sparse.controls) Object.defineProperty(control, 'solution', { get() { throw new Error('Solver read stored witness'); } });
		await qwen.fit(sparse, 7, 'auto');
		{
			const s = create(3, { points: 40, stage: 3, task: 'curve', subpoints: false }, qwen);
			const nativeParams = { a1: new Float64Array(N), a2: new Float64Array(N), a3: new Float64Array(N) };
			for (let i = 0; i < s.controls.length; i++) {
				const control = s.controls[i];
				control.value = control.enabled ? Math.max(control.min, Math.min(control.max, (i % 7) - 3)) : 0;
				nativeParams[['a1', 'a2', 'a3'][control.type]][control.x] = control.enabled ? control.value : 0;
			}
			qwen.evaluate(s); validate(s);
			const res = api.oneQwenCompute(nativeParams.a1, nativeParams.a2, nativeParams.a3, s.native.base);
			close(s.result, res, 1e-12);
		}
		// 1st and 2nd are point-local (own point / next point onward); the 3rd is not, so it is
		// covered by the functional block below instead of a locality assertion.
		for (const type of [0, 1]) {
			const causal = create(3, { points: 40, stage: 3, task: 'curve', subpoints: false }, qwen);
			causal.controls[1].value = 4;
			qwen.evaluate(causal);
			const before = values(causal.result);
			causal.controls.find(control => control.x === 18 && control.type === type).value = 5;
			qwen.evaluate(causal);
			for (let n = 0; n < 18; n++) assert.equal(causal.result[n], before[n]);
			assert.ok(causal.result.some((value, n) => n >= 18 && Math.abs(value - before[n]) > 1e-6));
		}
		{
			// qwen's 3rd damps every earlier 2nd (env[p < own]) and smooths from its point onward,
			// so it is intentionally non-local; verify it measurably reshapes a 1st+2nd curve.
			const build = (a3at18) => {
				const s = create(3, { points: 40, stage: 3, task: 'curve', subpoints: false }, qwen);
				for (const c of s.controls) if (c.type === 0 && c.x === 5) c.value = 2;
				for (const c of s.controls) if (c.type === 1 && c.x === 5) c.value = 2;
				for (const c of s.controls) if (c.type === 2 && c.x === 18) c.value = a3at18;
				qwen.evaluate(s);
				return values(s.result);
			};
			const r0 = build(0), r1 = build(0.6);
			assert.ok(r0.some((v, n) => Math.abs(v - r1[n]) > 1e-6));
		}
		{
			const config = { points: 40, stage: 3, task: 'curve', subpoints: false };
			const cooperative = create(19, config, qwen);
			const synchronous = create(19, config, qwen);
			let yields = 0;
			await qwen.fit(cooperative, 7, 'auto', async () => { yields++; });
			await qwen.fit(synchronous, 7, 'auto');
			assert.ok(yields >= 40);
			assert.deepEqual(cooperative.controls.map(c => c.value), synchronous.controls.map(c => c.value));
		}
	}
	for (const eng of Object.values(api.engines)) {
		const pts = eng.capabilities.pointCounts.includes(12) ? 12 : eng.capabilities.pointCounts[0];
		let exactZeroSamples = 0, totalSamples = 0, matchedSamples = 0;
		for (const seed of [1, 2, 3]) {
			const hs = create(seed, { points: pts, stage: 3, task: 'curve', subpoints: false }, eng);
			for (const mask of [3, 7]) {
				await eng.fit(hs, mask, 'human'); fits++;
				eng.evaluate(hs); validate(hs, mask);
			}
			for (let n = 0; n < hs.N; n++) {
				const err = Math.abs(hs.result[n] - hs.target[n]);
				if (err <= hs.tolerance) matchedSamples++;
				if (err < 1e-6) exactZeroSamples++;
				totalSamples++;
			}
		}
		assert.ok(matchedSamples > totalSamples * 0.5, `${eng.id} human should solve most samples`);
		assert.ok(exactZeroSamples < totalSamples, `${eng.id} human must satisfice rather than grind every sample to zero`);
		// correction contract: a session carrying real loss must fit to the same answer as
		// a clean one, and a two-tool corruption at one point must survive any single move
		const config = { points: pts, stage: 3, task: 'curve', subpoints: false };
		const clean = create(1, config, eng);
		for (const control of clean.controls) control.value = control.solution;
		await eng.fit(clean, 7, 'auto'); fits++;
		const lossy = create(1, config, eng);
		for (const control of lossy.controls) control.value = control.solution;
		for (const control of lossy.controls) if (control.enabled)
			control.value = Math.max(control.min, Math.min(control.max, control.value + (control.value >= 0 ? 2 : -2)));
		eng.evaluate(lossy);
		let carried = 0;
		for (let n = 0; n < lossy.N; n++) carried = Math.max(carried, Math.abs(lossy.result[n] - lossy.target[n]));
		assert.ok(carried > 4 * lossy.tolerance, `${eng.id} corruption must create real loss`);
		await eng.fit(lossy, 7, 'auto'); fits++;
		eng.evaluate(lossy); validate(lossy, 7);
		assert.deepEqual(lossy.controls.map(c => c.value), clean.controls.map(c => c.value), `${eng.id} fit must ignore the loss it starts from`);
		const probe = create(1, config, eng);
		for (const control of probe.controls) control.value = control.solution;
		const windowError = (s, k) => {
			let max = 0;
			for (let n = s.points[k]; n < s.N; n++) max = Math.max(max, Math.abs(s.result[n] - s.target[n]));
			return max;
		};
		let spot = -1, pair = null;
		for (let k = 0; k < probe.points.length && spot < 0; k++) {
			const keep = [0, 1, 2].map(t => probe.controls[k * 3 + t].value);
			for (const candidate of [[0, 1], [0, 2], [1, 2]]) {
				if (candidate.some(t => !probe.controls[k * 3 + t].enabled)) continue;
				const solo = [0, 0];
				for (let side = 0; side < 2; side++) {
					for (let t = 0; t < 3; t++) probe.controls[k * 3 + t].value = keep[t];
					const control = probe.controls[k * 3 + candidate[side]];
					control.value = Math.max(control.min, Math.min(control.max, control.value + (control.value >= 0 ? 2 : -2)));
					eng.evaluate(probe);
					solo[side] = windowError(probe, k);
				}
				for (let t = 0; t < 3; t++) probe.controls[k * 3 + t].value = keep[t];
				for (const t of candidate) {
					const control = probe.controls[k * 3 + t];
					control.value = Math.max(control.min, Math.min(control.max, control.value + (control.value >= 0 ? 2 : -2)));
				}
				eng.evaluate(probe);
				if (windowError(probe, k) > 4 * probe.tolerance && Math.min(...solo) > 2 * probe.tolerance) { spot = k; pair = candidate; }
				for (let t = 0; t < 3; t++) probe.controls[k * 3 + t].value = keep[t];
				eng.evaluate(probe);
			}
		}
		assert.ok(spot >= 0, `${eng.id} must have a point where two tools each carry real loss`);
		for (const t of pair) {
			const control = probe.controls[spot * 3 + t];
			control.value = Math.max(control.min, Math.min(control.max, control.value + (control.value >= 0 ? 2 : -2)));
		}
		eng.evaluate(probe);
		let bestSingle = Infinity;
		for (let t = 0; t < 3; t++) {
			const control = probe.controls[spot * 3 + t], keep = control.value;
			const steps = Math.round((control.max - control.min) / control.step);
			for (let i = 0; i <= steps; i++) {
				control.value = control.min + i * control.step;
				eng.evaluate(probe);
				bestSingle = Math.min(bestSingle, windowError(probe, spot));
			}
			control.value = keep;
			eng.evaluate(probe);
		}
		assert.ok(bestSingle >= probe.tolerance, `${eng.id} one control move must not clear a two-tool corruption (best max error ${bestSingle.toFixed(4)})`);
	}
	const forward = create(20261203, options);
	create(20261203, options, oneA);
	create(20261203, { points: 16, stage: 3, task: 'curve', subpoints: false }, api.engines['1-cB']);
	const back = create(20261203, options);
	assert.equal(snapshot(forward), snapshot(back));
	console.log(`contract_pass=1 sessions=${sessions} fits=${fits} max_generation_ms=${maximumGenerationMs.toFixed(1)} max_fit_ms=${maximumFitMs.toFixed(1)}`);
}

run().catch(error => { console.error(error); process.exitCode = 1; });
