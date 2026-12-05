// owns: composer: $, shared game object, boot and wiring between files. implements nothing
// edit for: load order, boot, wiring

const $ = id => document.getElementById(id);

const game = { skin: null, level: null, ctrl: null, adj: null, run: null, mode: 'debug', cursor: 0, phase: 1 };

function mainRefresh() {
	if (game.skin.draw) game.skin.draw(game);
	else plotDraw(game);
	slidersRefresh(game);
	toolbarStatus(game);
	turnRefresh(game);
	hintRender(game);
}

function mainLevel(seed) {
	levelStart(game, toolbarSkin(), seed || 1 + Math.floor(Math.random() * 99999), toolbarBaseMode());
	turnStart(game);
	slidersBuild(game, $('grid'), mainEdit);
	toolbarSync(game);
	toolbarNote('');
	mainRefresh();
}

function mainEdit(x) {
	turnFocus(game, x);
	levelApply(game, x);
	mainRefresh();
}

function mainSolution() {
	ctrlCopy(game.skin, game.ctrl, game.level.solution);
	levelApplyAll(game);
	toolbarNote('solution');
	mainRefresh();
}

function mainReset() {
	ctrlReset(game.skin, game.ctrl);
	levelApplyAll(game);
	toolbarNote('reset');
	mainRefresh();
}

function mainAuto(mask, label) {
	const t0 = performance.now();
	solverAuto(game, mask);
	toolbarNote(`auto=${label} ms=${(performance.now() - t0).toFixed(0)}`);
	mainRefresh();
}

function mainHuman() {
	const t0 = performance.now();
	solverHuman(game);
	toolbarNote(`human-like ms=${(performance.now() - t0).toFixed(0)}`);
	mainRefresh();
}

function boot() {
	plotInit($('canv'));
	overlayInit($('overlay'));
	minigameRegister(mgStop);
	toolbarBuild($('toolbar'), $('status'), { level: mainLevel, solution: mainSolution, reset: mainReset, auto: mainAuto, human: mainHuman, redraw: mainRefresh });
	turnBuild($('turnbar'), game, { changed: mainRefresh, note: toolbarNote, level: mainLevel });
	hintBuild($('turnbar'), mainRefresh);
	mainLevel(1);
	window.addEventListener('resize', mainRefresh);
}

// node loads every page script for experiments; only the browser boots
if (typeof document !== 'undefined') boot();
