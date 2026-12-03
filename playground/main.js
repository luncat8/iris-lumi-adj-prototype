// owns: composer — $, shared playground state, boot and wiring. implements nothing
// edit for: load order, boot, wiring

const $ = id => document.getElementById(id);

const pg = { seed: 1, baseMode: 'flat', subpoints: false, engine: null, ev: null };

function pgRefresh() {
	const eng = registryActive();
	if (!eng) return;
	const ev = eng.evaluate();
	pg.engine = eng;
	pg.ev = ev;
	chartDraw(eng, ev);
	gridRefresh(eng, ev);
	toolbarRefresh(eng, ev, pg.seed, pg.baseMode, pg.subpoints);
}

// hover only redraws the chart from the last evaluate; no grid/toolbar churn per mousemove
function pgHover() {
	if (pg.engine && pg.ev) chartDraw(pg.engine, pg.ev);
}

function pgNewLevel() {
	const eng = registryActive();
	eng.generate(pg.seed, pg.baseMode);
	eng.setSubpoints(pg.subpoints);
	gridBuild(eng, $('grid'), pgEdit);
	toolbarSync(eng, pg.seed, pg.baseMode, pg.subpoints);
	pgRefresh();
}

function pgEdit(id, i, v) {
	registryActive().setValue(id, i, v);
	pgRefresh();
}

function pgEngine(id) {
	registryChoose(id);
	pgNewLevel();
}

function pgSeed(v) {
	pg.seed = Math.max(1, parseInt(v, 10) || 1);
	pgNewLevel();
}

function pgBase(mode) {
	pg.baseMode = mode;
	pgNewLevel();
}

function pgSubpoints(on) {
	pg.subpoints = on;
	registryActive().setSubpoints(on);
	pgRefresh();
}

function pgAuto(mask) {
	const t0 = performance.now();
	const r = registryActive().autoFit(mask);
	toolbarNote(`auto mask=${mask} solved=${r.solved.toFixed(2)} max=${r.maxErr.toFixed(3)} ms=${(performance.now() - t0).toFixed(0)}`);
	pgRefresh();
}

function pgHuman() {
	const t0 = performance.now();
	const r = registryActive().humanLike();
	toolbarNote(`human-like solved=${r.solved.toFixed(2)} max=${r.maxErr.toFixed(3)} ms=${(performance.now() - t0).toFixed(0)}`);
	pgRefresh();
}

function pgSolution() {
	registryActive().showSolution();
	toolbarNote('solution');
	pgRefresh();
}

function pgReset() {
	registryActive().resetControls();
	toolbarNote('reset');
	pgRefresh();
}

function pgCurve(key, on) {
	pgChart.view[key] = on;
	pgRefresh();
}

function boot() {
	registrySet([e1e, e1a, e1b, e1cA, e1cB, e1cC, eqwen, eclaude]);
	chartInit($('canv'));
	chartHookHover(pgHover);
	toolbarBuild($('toolbar'), $('status'), {
		engine: pgEngine, seed: pgSeed, base: pgBase, subpoints: pgSubpoints,
		new: pgNewLevel, reset: pgReset, solution: pgSolution,
		auto: pgAuto, human: pgHuman, curve: pgCurve,
	});
	registryChoose('1-e');
	pgNewLevel();
	window.addEventListener('resize', pgRefresh);
}

if (typeof document !== 'undefined') boot();
