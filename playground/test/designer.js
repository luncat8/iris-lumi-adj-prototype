// owns: preset generator and legal-witness regression checks
// edit for: authored-sequence preservation and analysis evidence

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const designer = require('../designer.js');
const design = designer.defaultDesign();
const before = JSON.stringify(design);
const level = designer.makeLevelFromPreset(design);
assert.deepEqual(level.sol.a, design.preset.a);
assert.deepEqual(level.sol.b, design.preset.b);
assert.deepEqual(designer.makeLevelFromPreset(design).target, level.target);
const analysis = designer.analyze(level, design);
assert.equal(analysis.prescribedLegal, true);
assert.equal(analysis.solvable, true);
assert.equal(analysis.solvability, 'witness');
designer.recommend(analysis, design);
assert.equal(JSON.stringify(design), before);
assert.ok(designer.report(level, analysis, design).includes('uncalibrated'));

const blocked = designer.cloneDesign(design);
blocked.unlock.bFrom = blocked.points;
blocked.unlock.cFrom = blocked.points;
const blockedLevel = designer.makeLevelFromPreset(blocked);
const blockedAnalysis = designer.analyze(blockedLevel, blocked, { proof: false });
assert.equal(blockedAnalysis.prescribedLegal, false);
assert.equal(blockedAnalysis.solvable, false);
assert.equal(blockedAnalysis.solvability, 'unknown');
assert.ok(designer.recommend(blockedAnalysis, blocked).some(r => r.id === 'prescribed-unavailable'));
assert.ok(!designer.report(blockedLevel, blockedAnalysis, blocked).includes('certified impossible'));

const invalid = designer.cloneDesign(design);
invalid.preset.a.pop();
assert.throws(() => designer.makeLevelFromPreset(invalid), /points entries/);
invalid.preset.a.push(NaN);
assert.throws(() => designer.makeLevelFromPreset(invalid), /integers/);
invalid.preset.a[invalid.points - 1] = 0;
invalid.preset.mg[3].solve = 2;
assert.throws(() => designer.makeLevelFromPreset(invalid), /0\.\.1/);

// Browser globals live in the lexical environment, not necessarily on window.
const context = vm.createContext({ console });
const root = path.resolve(__dirname, '../..');
for (const file of ['prototype/1/1-b/src/game/model.js', 'playground/designer.js']) {
	vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
assert.equal(vm.runInContext('playgroundDesigner().defaultDesign().points', context), 12);
assert.equal(vm.runInContext('(() => { const d = playgroundDesigner(); const p = d.defaultDesign(); return d.analyze(d.makeLevelFromPreset(p), p, { proof: false }).solvable; })()', context), true);
console.log('designer_contract=pass prescribed_preserved=true blocked_witness_rejected=true classic_script=pass');

async function tuningChecks() {
	const model = require('../designer-model.js')();
	const points = Array.from({ length: 8 }, (_, k) => k * 6);
	const snapshot = { engine: '1-b', seed: 42, task: 'curve', points,
		controls: points.flatMap((x, k) => [0, 1, 2].map(type => ({ x, type, enabled: type !== 2 || k === 2 || k === 5, value: type === 0 ? k % 3 : type === 1 ? (k === 0 ? 1 : 0) : 6 }))) };
	const d = model.capture(snapshot), initial = JSON.stringify(d);
	assert.ok(d.locks.a.every(Boolean));
	assert.ok(d.locks.minigame.every(Boolean));
	const easy = model.math.cloneDesign(d);
	easy.preset.mg.forEach(m => { m.solve = 1; });
	const hard = model.math.cloneDesign(easy);
	hard.preset.mg.forEach(m => { m.solve = 0; });
	assert.deepEqual(model.math.makeLevelFromPreset(hard).target, model.math.makeLevelFromPreset(easy).target, 'Completion must not move the optimal target');
	assert.deepEqual(model.math.effectiveParams(hard.preset), model.math.effectiveParams(easy.preset));
	assert.notDeepEqual(model.inspect(hard, false).humanParams, model.inspect(easy, false).humanParams);
	const line = model.math.cloneDesign(d); line.task = 'line';
	const target = model.math.makeLevelFromPreset(line).target;
	for (let i = 2; i < target.length; i++) assert.ok(Math.abs((target[i] - target[i - 1]) - (target[1] - target[0])) < 1e-10);

	for (const key of model.fields) d.locks[key].fill(true);
	d.target = { difficulty: 1, band: 0, balance: true };
	const frozen = JSON.stringify(d), locked = await model.tune(d);
	assert.equal(JSON.stringify(d), frozen);
	assert.deepEqual(locked.design, d);
	assert.equal(locked.evaluations, 0);
	assert.equal(locked.met, false);
	assert.match(locked.reason, /not proof/);

	const partial = JSON.parse(initial);
	partial.locks.b[0] = true; partial.locks.c[2] = true; partial.locks.quality[5] = true;
	let yields = 0;
	const tuned = await model.tune(partial, async () => { yields++; }, 16);
	assert.ok(tuned.evaluations <= 16);
	assert.equal(yields, tuned.evaluations);
	assert.deepEqual(tuned.design.preset.a, partial.preset.a);
	assert.deepEqual(tuned.design.preset.mg.map(m => m.open), partial.preset.mg.map(m => m.open));
	assert.equal(tuned.design.preset.b[0], partial.preset.b[0]);
	assert.equal(tuned.design.preset.mg[2].strength, partial.preset.mg[2].strength);
	assert.equal(tuned.design.preset.mg[5].solve, partial.preset.mg[5].solve);
	assert.equal(model.legal(tuned.design), true);
	assert.ok(model.loss(tuned.design, tuned.analysis) <= model.loss(partial, model.inspect(partial, false)));
	assert.deepEqual((await model.tune(partial, undefined, 16)).design, tuned.design);

	for (const file of ['playground/designer-model.js', 'playground/designer-session.js', 'playground/engines/e1b.js']) {
		vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
	}
	context.authored = partial;
	vm.runInContext('var authoredSession = playground1bCreate(42, { designer: authored });', context);
	assert.equal(vm.runInContext('authoredSession.controls.every(c => c.enabled || c.solution === 0)', context), true);
	vm.runInContext('for (const c of authoredSession.controls) c.value = c.solution; playground1bEvaluate(authoredSession);', context);
	assert.ok(vm.runInContext('Math.max(...authoredSession.result.map((v, n) => Math.abs(v - authoredSession.target[n])))', context) < 1e-10);
	for (const mask of [1, 2, 4, 7]) {
		await vm.runInContext(`playground1bFit(authoredSession, ${mask}, 'auto')`, context);
		assert.equal(vm.runInContext(`authoredSession.controls.every(c => (!c.enabled || !(${mask} & (1 << c.type))) ? c.value === 0 : c.value >= c.min && c.value <= c.max)`, context), true);
	}
	const storyline = model.capture({ ...snapshot, controls: snapshot.controls.map(c => ({ ...c, value: c.type === 1 ? 0 : c.value })) });
	const generated = await model.tune(storyline);
	assert.equal(generated.met, true, 'A fixed story/minigame schedule can reach the requested target with free fields');
	assert.deepEqual(generated.design.preset.a, storyline.preset.a);
	assert.deepEqual(generated.design.preset.mg.map(m => m.open), storyline.preset.mg.map(m => m.open));
	assert.ok(generated.analysis.difficulty >= 0.4 && generated.analysis.difficulty <= 0.7);
	assert.ok(generated.analysis.proof1.complete && !generated.analysis.proof1.found);
	assert.ok(generated.analysis.proof12.complete && !generated.analysis.proof12.found);
	const storyPoints = Array.from({ length: 12 }, (_, k) => k * 6);
	const dress = [0, 1, 1, 2, -1, 0, 1, 2, -2, 1, 0, 1];
	const storyDraft = model.capture({ engine: '1-b', seed: 42, task: 'curve', points: storyPoints,
		controls: storyPoints.flatMap((x, k) => [0, 1, 2].map(type => ({ x, type, enabled: type !== 2 || [2, 5, 8].includes(k), value: type === 0 ? dress[k] : 0 }))) });
	const storyResult = await model.tune(storyDraft);
	assert.equal(storyResult.met, true, 'Initial zero-valued free tools must not trap fixed-story generation');
	assert.deepEqual(storyResult.design.preset.a, dress);
	assert.deepEqual(storyResult.design.preset.mg.map(m => m.open), storyDraft.preset.mg.map(m => m.open));
	assert.equal(storyResult.analysis.prescribedLegal, true);
	console.log('designer_tuning=pass group_locks=pass point_locks=pass quality_target_invariance=pass authored_contract=pass');
}
tuningChecks().catch(error => { console.error(error); process.exitCode = 1; });
