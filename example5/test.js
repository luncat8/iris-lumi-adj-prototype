// owns: deterministic model contract for the standalone rhythm game
// edit for: mechanics and progression regressions

const assert = require('node:assert/strict');
const game = require('./model.js');

function moveTo(state, point) {
	while (state.cursor < point) assert.equal(game.bellNightAdvance(state), true);
}

function testAuthoredArchive() {
	const first = game.bellNightCreate(), second = game.bellNightCreate();
	assert.deepEqual(Array.from(first.target), Array.from(second.target));
	assert.deepEqual(Array.from(first.result), Array.from(second.result));
	for (const value of first.controls.striker) assert.equal(value, 0);
	for (const value of first.controls.spring) assert.equal(value, 0);
	for (const value of first.controls.escapement) assert.equal(value, 0);
	first.controls.striker.set(game.BELL_NIGHT_REFERENCE.striker);
	first.controls.spring.set(game.BELL_NIGHT_REFERENCE.spring);
	first.controls.escapement.set(game.BELL_NIGHT_REFERENCE.escapement);
	game.bellNightEvaluate(first);
	assert.equal(game.bellNightSummary(first).aligned, game.BELL_NIGHT_STOPS.length, 'authored tuning reproduces the archive');
	assert.equal(game.bellNightSummary(first).rms, 0);
}

function testStrikerIsLocalWithAFadingEcho() {
	const state = game.bellNightCreate();
	moveTo(state, 2);
	const before = Array.from(state.result);
	assert.equal(game.bellNightSetStriker(state, 2), true);
	assert.equal(state.result[0], before[0]);
	assert.equal(state.result[1], before[1]);
	assert.equal(state.result[2] - before[2], 0.32);
	assert.ok(Math.abs(state.result[3] - before[3] - 0.07) < 1e-12);
	assert.ok(Math.abs(state.result[4] - before[4] - 0.0168) < 1e-12);
}

function testSpringBeginsAtTheNextBell() {
	const state = game.bellNightCreate();
	moveTo(state, 2);
	const before = Array.from(state.result);
	assert.equal(game.bellNightSetSpring(state, 2), true);
	assert.equal(state.result[0], before[0]);
	assert.equal(state.result[1], before[1]);
	assert.equal(state.result[2], before[2]);
	assert.notEqual(state.result[3], before[3]);
	assert.notEqual(state.result[4], before[4]);
	assert.equal(game.bellNightSetSpring(state, -3), true);
	assert.equal(state.controls.spring[2], -2, 'spring settings snap to their legal range');
}

function testEscapementChallenge() {
	const state = game.bellNightCreate();
	assert.equal(game.bellNightEscapementAvailable(0), false);
	assert.equal(game.bellNightBeginEscapement(state, 0), false);
	moveTo(state, 3);
	assert.equal(game.bellNightEscapementAvailable(3), true);
	assert.equal(game.bellNightBeginEscapement(state, 100), true);
	assert.equal(game.bellNightSetStriker(state, 1), false, 'controls are frozen during the timing game');
	assert.equal(game.bellNightTapEscapement(state, 550), false);
	assert.equal(game.bellNightTapEscapement(state, 1450), false);
	assert.equal(game.bellNightTapEscapement(state, 2350), true);
	assert.equal(state.minigame.quality, 1);
	assert.equal(state.controls.escapement[3], 0.84);
	assert.equal(state.controls.calibrated[3], 1);
	moveTo(state, 5);
	state.controls.escapement[5] = 0.31;
	assert.equal(game.bellNightBeginEscapement(state, 0), true);
	assert.equal(game.bellNightCancelEscapement(state), true);
	assert.equal(state.controls.escapement[5], 0.31, 'an interrupted attempt preserves its previous calibration');
}

function testResetAndEndingLifecycle() {
	const state = game.bellNightCreate();
	moveTo(state, 2);
	game.bellNightSetStriker(state, 2);
	game.bellNightSetSpring(state, 1);
	assert.equal(game.bellNightResetBell(state), true);
	assert.equal(state.controls.striker[2], 0);
	assert.equal(state.controls.spring[2], 0);
	assert.equal(state.sealed[0], 1);
	for (let x = state.cursor; x < game.BELL_NIGHT_STOPS.length; x++) game.bellNightAdvance(state);
	assert.equal(state.finished, true);
	assert.equal(Array.from(state.sealed).reduce((sum, value) => sum + value, 0), game.BELL_NIGHT_STOPS.length);
	assert.equal(game.bellNightReopenFinal(state), true);
	assert.equal(state.cursor, game.BELL_NIGHT_STOPS.length - 1);
	assert.equal(state.finished, false);
	assert.equal(state.sealed[state.cursor], 1, 'reopening never clears the final seal');
	assert.equal(game.bellNightSetStriker(state, 1), true);
	assert.equal(game.bellNightAdvance(state), true);
	assert.equal(state.finished, true, 'the final bell can be re-sealed after revision');
}

function testStatusAndPendulum() {
	assert.equal(game.bellNightStatus(0), 'In time');
	assert.equal(game.bellNightStatus(-game.BELL_NIGHT_TOLERANCE * 2), 'Ahead');
	assert.equal(game.bellNightStatus(game.BELL_NIGHT_TOLERANCE * 2), 'Behind');
	assert.ok(Math.abs(game.bellNightPendulumPosition(0, game.BELL_NIGHT_ESCAPEMENT_PERIOD / 4) - 0.5) < 1e-12);
	assert.ok(Math.abs(game.bellNightPendulumPosition(0, game.BELL_NIGHT_ESCAPEMENT_PERIOD / 2) - 0.94) < 1e-12);
}

testAuthoredArchive();
testStrikerIsLocalWithAFadingEcho();
testSpringBeginsAtTheNextBell();
testEscapementChallenge();
testResetAndEndingLifecycle();
testStatusAndPendulum();
console.log('example5 model: 6 checks passed');