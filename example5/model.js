// owns: authored bell route, timing model, adjustments and progression
// edit for: stop data, rhythm effects, calibration and ending

const BELL_NIGHT_TOLERANCE = 0.16;
const BELL_NIGHT_SPRING_UNLOCK = 2;
const BELL_NIGHT_ESCAPEMENT_PERIOD = 1800;
const BELL_NIGHT_STOPS = [
	{ name: 'North Gate', note: 'C4', hz: 261.63, line: 'The arch answers the moon with a single clear note.', repair: false },
	{ name: 'Rain Court', note: 'D4', hz: 293.66, line: 'Copper gutters remember the old refrain.', repair: false },
	{ name: 'Glass Market', note: 'E4', hz: 329.63, line: 'The spring-key is waiting beneath the clockmaker’s awning.', repair: false },
	{ name: 'Bridge End', note: 'G4', hz: 392.00, line: 'A loose escapement makes the bridge bells shiver.', repair: true },
	{ name: 'Cedar Steps', note: 'A4', hz: 440.00, line: 'The hillside sends each strike back as a soft echo.', repair: false },
	{ name: 'Old Foundry', note: 'G4', hz: 392.00, line: 'The iron frame holds its breath between two beats.', repair: true },
	{ name: 'Moon Well', note: 'E4', hz: 329.63, line: 'A cool draft pulls the pendulum off its mark.', repair: false },
	{ name: 'High Belfry', note: 'C4', hz: 261.63, line: 'One last bell can call the whole valley home.', repair: true },
];
const BELL_NIGHT_BASE = [0.24, -0.18, 0.31, -0.26, 0.20, -0.29, 0.15, 0.22];
const BELL_NIGHT_REFERENCE = {
	striker: [1, -2, 2, -1, 0, 1, -2, 1],
	spring: [0, 0, 1, -1, 1, -1, 1, -1],
	escapement: [0, 0, 0, 0.72, 0, 0.64, 0, 0.78],
};

function bellNightCreate() {
	const state = {
		cursor: 0,
		finished: false,
		sealed: new Uint8Array(BELL_NIGHT_STOPS.length),
		controls: {
			striker: new Int8Array(BELL_NIGHT_STOPS.length),
			spring: new Int8Array(BELL_NIGHT_STOPS.length),
			escapement: new Float64Array(BELL_NIGHT_STOPS.length),
			calibrated: new Uint8Array(BELL_NIGHT_STOPS.length),
		},
		target: new Float64Array(BELL_NIGHT_STOPS.length),
		result: new Float64Array(BELL_NIGHT_STOPS.length),
		error: new Float64Array(BELL_NIGHT_STOPS.length),
		minigame: { active: false, point: -1, startAt: 0, taps: 0, total: 0, lastAccuracy: 0, quality: 0 },
	};
	bellNightSimulate(BELL_NIGHT_REFERENCE, state.target);
	bellNightEvaluate(state);
	return state;
}

function bellNightSimulate(controls, out) {
	let tail = 0, drift = 0, wave = 0, velocity = 0;
	for (let x = 0; x < BELL_NIGHT_STOPS.length; x++) {
		if (x > 0) {
			const previous = x - 1;
			const spring = controls.spring[previous];
			tail = tail * 0.24 + controls.striker[previous] * 0.035;
			drift += spring * 0.036;
			velocity = velocity * 0.62 - wave * 0.38 + spring * 0.09;
			wave += velocity;
		}
		wave *= 1 - controls.escapement[x] * 0.76;
		out[x] = BELL_NIGHT_BASE[x] + controls.striker[x] * 0.16 + tail + drift + wave;
	}
}

function bellNightEvaluate(state) {
	bellNightSimulate(state.controls, state.result);
	for (let x = 0; x < BELL_NIGHT_STOPS.length; x++) state.error[x] = state.result[x] - state.target[x];
	return state;
}

function bellNightSetStriker(state, value) {
	if (state.finished || state.minigame.active) return false;
	const x = state.cursor, next = Math.max(-3, Math.min(3, Math.round(Number(value))));
	if (!Number.isFinite(next) || next === state.controls.striker[x]) return false;
	state.controls.striker[x] = next;
	bellNightEvaluate(state);
	return true;
}

function bellNightSetSpring(state, value) {
	if (state.finished || state.minigame.active || state.cursor < BELL_NIGHT_SPRING_UNLOCK) return false;
	const x = state.cursor, next = Math.max(-2, Math.min(2, Math.round(Number(value))));
	if (!Number.isFinite(next) || next === state.controls.spring[x]) return false;
	state.controls.spring[x] = next;
	bellNightEvaluate(state);
	return true;
}

function bellNightResetBell(state) {
	if (state.finished || state.minigame.active) return false;
	const x = state.cursor;
	state.controls.striker[x] = 0;
	state.controls.spring[x] = 0;
	state.controls.escapement[x] = 0;
	state.controls.calibrated[x] = 0;
	bellNightEvaluate(state);
	return true;
}

function bellNightEscapementAvailable(x) {
	return x >= 0 && x < BELL_NIGHT_STOPS.length && BELL_NIGHT_STOPS[x].repair;
}

function bellNightBeginEscapement(state, now) {
	const x = state.cursor;
	if (state.finished || state.minigame.active || !bellNightEscapementAvailable(x)) return false;
	state.minigame.active = true;
	state.minigame.point = x;
	state.minigame.startAt = now;
	state.minigame.taps = 0;
	state.minigame.total = 0;
	state.minigame.lastAccuracy = 0;
	state.minigame.quality = 0;
	return true;
}

function bellNightPendulumPosition(startAt, now) {
	const elapsed = Math.max(0, now - startAt) % BELL_NIGHT_ESCAPEMENT_PERIOD;
	const phase = elapsed / BELL_NIGHT_ESCAPEMENT_PERIOD * Math.PI * 2 - Math.PI / 2;
	return 0.5 + 0.44 * Math.sin(phase);
}

function bellNightTapEscapement(state, now) {
	const game = state.minigame;
	if (!game.active || game.point !== state.cursor) return false;
	const position = bellNightPendulumPosition(game.startAt, now);
	game.lastAccuracy = 1 - Math.min(1, Math.abs(position - 0.5) / 0.44);
	game.total += game.lastAccuracy;
	game.taps++;
	if (game.taps < 3) return false;
	game.quality = game.total / 3;
	state.controls.escapement[game.point] = game.quality * 0.84;
	state.controls.calibrated[game.point] = 1;
	game.active = false;
	bellNightEvaluate(state);
	return true;
}

function bellNightCancelEscapement(state) {
	if (!state.minigame.active) return false;
	state.minigame.active = false;
	state.minigame.point = -1;
	return true;
}

function bellNightAdvance(state) {
	if (state.finished || state.minigame.active) return false;
	state.sealed[state.cursor] = 1;
	if (state.cursor === BELL_NIGHT_STOPS.length - 1) {
		state.finished = true;
		return true;
	}
	state.cursor++;
	return true;
}

function bellNightBack(state) {
	if (state.minigame.active || state.cursor === 0) return false;
	state.cursor--;
	state.finished = false;
	return true;
}

function bellNightReopenFinal(state) {
	if (!state.finished) return false;
	state.finished = false;
	return true;
}

function bellNightStatus(error) {
	if (Math.abs(error) <= BELL_NIGHT_TOLERANCE) return 'In time';
	return error < 0 ? 'Ahead' : 'Behind';
}

function bellNightSummary(state) {
	let aligned = 0, squared = 0, max = 0;
	for (let x = 0; x < BELL_NIGHT_STOPS.length; x++) {
		const miss = Math.abs(state.error[x]);
		if (miss <= BELL_NIGHT_TOLERANCE) aligned++;
		squared += miss * miss;
		if (miss > max) max = miss;
	}
	let title = 'The bells still remember';
	let text = 'The valley keeps the notes you found. There is always another moonrise.';
	if (aligned >= 6) {
		title = 'The valley answers';
		text = 'Eight rooftops glow as the midnight hymn travels from bell to bell and returns whole.';
	} else if (aligned >= 3) {
		title = 'A melody returns';
		text = 'The old tune is not whole yet, but the town can hum it again.';
	}
	return { aligned, total: BELL_NIGHT_STOPS.length, percent: Math.round(aligned / BELL_NIGHT_STOPS.length * 100), rms: Math.sqrt(squared / BELL_NIGHT_STOPS.length), max, title, text };
}

if (typeof module !== 'undefined') module.exports = {
	BELL_NIGHT_TOLERANCE,
	BELL_NIGHT_SPRING_UNLOCK,
	BELL_NIGHT_ESCAPEMENT_PERIOD,
	BELL_NIGHT_STOPS,
	BELL_NIGHT_REFERENCE,
	bellNightCreate,
	bellNightEvaluate,
	bellNightSetStriker,
	bellNightSetSpring,
	bellNightResetBell,
	bellNightEscapementAvailable,
	bellNightBeginEscapement,
	bellNightPendulumPosition,
	bellNightTapEscapement,
	bellNightCancelEscapement,
	bellNightAdvance,
	bellNightBack,
	bellNightReopenFinal,
	bellNightStatus,
	bellNightSummary,
};