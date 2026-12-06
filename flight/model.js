// owns: flight corridor scenario, trial feedback and checkpoint progression
// edit for: mission generation, availability, assist and redo rules

const FLIGHT_GATE_TRIES = 8, FLIGHT_HELP = 15;
const FLIGHT_TRIMS = 4, FLIGHT_DAMPERS = 3, FLIGHT_GAMES = 1;
// upstream seal slips the next point must answer: pulse and damper by up to 3 and trim
// by 1 must recover to the mid band with the offered tools; the trim's double slip only
// has to be answered, since its trend offset is permanent and nothing downstream can
// wash it out - bigger trim scars are what reopening an earlier point is for
const FLIGHT_SLIPS = [[0, 3, 55], [1, 1, 55], [1, 2, 0], [2, 3, 55]];

// rolled once per route so each story point offers a different toolset: trim opens at
// point 2, damper at point 4, and the odds leave some points without a minigame. Where
// a trim is online the damper is offered next with near certainty, a trim persists once
// offered, and every point keeps the pulse or the trim - no point is dead on arrival.
function flightAvailability(seed, attempt, count) {
	const random = mulberry32(((seed ^ 0x2b9e71d3) + attempt * 0x9e3779b9) >>> 0);
	const odds = [.9, .7, .6, .3], opens = [0, 1, 3, 0];
	const matrix = new Uint8Array(count * 4);
	for (let k = 0; k < count; k++) {
		for (let kind = 0; kind < 4; kind++) {
			let chance = odds[kind];
			if (kind === 1 && k > opens[1] && matrix[(k - 1) * 4 + 1]) chance = .9;
			if (kind === 2 && k >= opens[2] && (matrix[k * 4 + 1] || (k && matrix[(k - 1) * 4 + 1]))) chance = .95;
			matrix[k * 4 + kind] = k >= opens[kind] && random() < chance ? 1 : 0;
		}
		if (!matrix[k * 4] && !matrix[k * 4 + 1]) matrix[k * 4] = 1;
	}
	return matrix;
}

function flightReading(session, index, out) {
	const start = session.points[index], end = index + 1 < session.points.length ? session.points[index + 1] : session.N;
	let square = 0, bias = 0;
	for (let n = start; n < end; n++) {
		const error = session.result[n] - session.target[n];
		square += error * error; bias += error;
	}
	out.rms = Math.sqrt(square / (end - start));
	out.bias = bias / (end - start);
	out.score = 100 / (1 + (out.rms / .5) ** 2);
	return out;
}

const flightRead = { rms: 0, bias: 0, score: 0 };

// exhaustive coordinate passes over the tools one point offers - what a persistent
// pilot can reach from whatever state the route is in
function flightPolish(session, k, passes) {
	for (let pass = 0; pass < passes; pass++) {
		let moved = false;
		for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			let best = item.value, top = flightReading(session, k, flightRead).score;
			for (let value = item.min; value <= item.max; value++) {
				item.value = value;
				playground1b.evaluate(session);
				const got = flightReading(session, k, flightRead).score;
				if (got > top + 1e-9) { top = got; best = value; moved = true; }
			}
			item.value = best;
			playground1b.evaluate(session);
		}
		if (!moved) break;
	}
	return flightReading(session, k, flightRead).score;
}

// a route is accepted only when every point can answer a typical upstream slip with the
// tools it offers - correctability is a generated property, and a failing roll throws
// the matrix and the corridor away and draws again
function flightGate(session) {
	// a route may not dodge the slip checks by starving its tools: the drift and its
	// damper must actually be offered along the way, or the corridor has no story
	let misses = 0, trims = 0, dampers = 0, games = 0;
	for (let k = 1; k < session.points.length; k++) {
		trims += session.availability[k * 4 + 1];
		if (k >= 3) dampers += session.availability[k * 4 + 2];
		games += session.availability[k * 4 + 3];
	}
	if (trims < FLIGHT_TRIMS) misses += FLIGHT_TRIMS - trims;
	if (dampers < FLIGHT_DAMPERS) misses += FLIGHT_DAMPERS - dampers;
	if (games < FLIGHT_GAMES) misses += FLIGHT_GAMES - games;
	for (let k = 1; k < session.points.length; k++) {
		for (let j = 0; j < k; j++) for (let type = 0; type < 3; type++) {
			const item = session.controls[j * 3 + type];
			item.value = session.availability[j * 4 + type] ? item.solution : 0;
		}
		playground1b.evaluate(session);
		for (const [type, span, floor] of FLIGHT_SLIPS) {
			if (!session.availability[(k - 1) * 4 + type]) continue;
			const item = session.controls[(k - 1) * 3 + type];
			for (const sign of [1, -1]) for (let d = 1; d <= span; d++) {
				const shifted = item.value + sign * d;
				if (shifted < item.min || shifted > item.max || shifted === item.value) continue;
				const tools = [session.controls[k * 3].value, session.controls[k * 3 + 1].value, session.controls[k * 3 + 2].value];
				const slipped = item.value;
				item.value = shifted;
				playground1b.evaluate(session);
				const arrival = flightReading(session, k, flightRead).score;
				const got = flightPolish(session, k, 2);
				if (got < floor || (floor === 0 && got < arrival + FLIGHT_HELP)) misses++;
				item.value = slipped;
				session.controls[k * 3].value = tools[0];
				session.controls[k * 3 + 1].value = tools[1];
				session.controls[k * 3 + 2].value = tools[2];
				playground1b.evaluate(session);
			}
		}
	}
	return misses;
}

function flightMission(engine, seed = 81273) {
	const count = 8, scores = new Float64Array(count), sealed = new Uint8Array(count), arrival = new Float64Array(2);
	const entry = new Int16Array(3), orig = new Int16Array(6), best = new Int16Array(6);
	const scratch = {}, scratchPrev = {}, minigame = new Uint8Array(count);
	let session, sector, finished, undoType, undoValue;
	function reading(index, out) { return flightReading(session, index, out); }
	// every sector's score stays live: an upstream edit repaints downstream points
	// instead of erasing them, so the route always shows the whole solution state
	function evaluate() {
		engine.evaluate(session);
		for (let k = 0; k < count; k++) scores[k] = reading(k, scratch).score;
	}
	function control(type) { return session.controls[sector * 3 + type]; }
	function available(kind) { return !!session.availability[sector * 4 + kind]; }
	function remember() {
		for (let type = 0; type < 3; type++) entry[type] = control(type).value;
		arrival[0] = scores[sector];
		arrival[1] = sector + 1 < count ? scores[sector + 1] : 0;
		undoType = -1;
	}
	function restart(nextSeed = seed) {
		seed = nextSeed;
		session = engine.create(seed, { points: count, stage: 3, task: 'curve', subpoints: false });
		sector = 0; finished = false; sealed.fill(0); minigame.fill(0); evaluate(); remember();
	}
	function set(type, value) {
		if (finished || !Number.isInteger(type) || type < 0 || type > 2 || !Number.isFinite(value)) return;
		const item = control(type);
		if (!available(type)) return;
		const next = Math.max(item.min, Math.min(item.max, Math.round(value)));
		if (item.value === next) return;
		undoType = type; undoValue = item.value; item.value = next;
		evaluate();
	}
	function undo() {
		if (finished || undoType < 0) return;
		control(undoType).value = undoValue; undoType = -1;
		evaluate();
	}
	function reset() {
		if (finished) return;
		for (let type = 0; type < 3; type++) control(type).value = entry[type];
		undoType = -1; evaluate();
	}
	function allSealed() { return sealed.every(flag => flag); }
	function commit() { if (!finished) sealed[sector] = 1; }
	function advance() {
		if (finished || !sealed[sector]) return;
		if (sector === count - 1) { finished = allSealed(); return; }
		sector++; remember();
	}
	// Opening the current point seals it, including the final chapter.
	function goto(target) {
		if (!Number.isInteger(target) || target < 0 || target >= count) return;
		if (target === sector) sealed[sector] = 1;
		else if (target > sector) { sealed.fill(1, sector, target); sector = target; remember(); }
		else { sector = target; finished = false; remember(); }
		if (sector === count - 1 && allSealed()) finished = true;
	}
	function back() { goto(sector - 1); }
	function total() { let sum = 0; for (let k = 0; k < count; k++) if (sealed[k]) sum += scores[k]; return sum; }
	// the assist raises the weaker sector first, so fixing the current one can never
	// spend the previous sector's score and vice versa
	function objective(from) {
		let min = reading(sector, scratch).score;
		if (from < sector) min = Math.min(min, reading(from, scratchPrev).score);
		return min;
	}
	// the helper is the autopilot: full tiers may use every tool including offline ones,
	// degraded tiers stay inside the player's online trim and damping
	function improve(from, mask, helper) {
		for (let pass = 0; pass < 4; pass++) {
			let moved = false;
			for (let k = sector; k >= from; k--) for (let type = 0; type < 3; type++) {
				if (!(mask & (1 << type))) continue;
				const item = session.controls[k * 3 + type];
				if (!helper && !session.availability[k * 4 + type]) continue;
				let keep = item.value, top = objective(from);
				for (let value = item.min; value <= item.max; value++) {
					item.value = value; engine.evaluate(session);
					const score = objective(from);
					if (score > top + 1e-9) { top = score; keep = value; moved = true; }
				}
				item.value = keep; engine.evaluate(session);
			}
			if (!moved) break;
		}
	}
	function settle(from) {
		let n = 0;
		for (let k = from; k <= sector; k++) for (let type = 0; type < 3; type++)
			if (session.controls[k * 3 + type].value !== orig[n++]) undoType = -1;
		evaluate();
	}
	// degraded tiers walk only part-way toward the searched optimum; the arrival state
	// stays a candidate so a partial assist never lands below the sector's start
	function degrade(from, pct) {
		for (let type = 0; type < 3; type++) best[type] = session.controls[sector * 3 + type].value;
		const steps = Math.floor(pct / 10);
		let win = 0, top = -Infinity;
		for (let step = 0; step <= steps; step++) {
			const t = step / 10;
			for (let type = 1; type <= 2; type++) {
				const item = session.controls[sector * 3 + type];
				if (session.availability[sector * 4 + type]) item.value = Math.round(orig[type] + t * (best[type] - orig[type]));
			}
			engine.evaluate(session);
			const score = reading(sector, scratch).score;
			if (score > top + 1e-9) { top = score; win = step; }
		}
		for (let type = 0; type < 3; type++) session.controls[sector * 3 + type].value = entry[type];
		engine.evaluate(session);
		if (reading(sector, scratch).score > top + 1e-9) { settle(from); return; }
		const t = win / 10;
		for (let type = 1; type <= 2; type++) {
			const item = session.controls[sector * 3 + type];
			if (session.availability[sector * 4 + type]) item.value = Math.round(orig[type] + t * (best[type] - orig[type]));
		}
		engine.evaluate(session);
		settle(from);
	}
	function assist(pct) {
		if (finished || !Number.isFinite(pct) || !available(3)) return;
		minigame[sector] = Math.max(0, Math.min(100, Math.round(pct)));
		const degraded = minigame[sector] < 90;
		const from = minigame[sector] >= 100 && sector > 0 ? sector - 1 : sector;
		const mask = degraded ? 6 : 7;
		let n = 0;
		for (let k = from; k <= sector; k++) for (let type = 0; type < 3; type++) orig[n++] = session.controls[k * 3 + type].value;
		// the current sector is solved on its own first, so the pair search that follows
		// cannot spend its score while dragging the previous sector up
		improve(sector, mask, !degraded);
		if (from < sector) improve(from, mask, !degraded);
		if (!degraded) { settle(from); return; }
		degrade(from, minigame[sector]);
	}
	restart();
	return { count, scores, sealed, arrival, reading, control, available, assist, minigame, set, undo, reset, commit, advance, back, goto, total, restart,
		get seed() { return seed; }, get session() { return session; }, get sector() { return sector; },
		get finished() { return finished; }, get canUndo() { return !finished && undoType >= 0; } };
}

function flightScenario() {
	// the corridor is generated from the online tools only, so locked points stay reachable;
	// every control stays engine-enabled so offline values the helper sets survive evaluation
	function roll(session, integer, random) {
		let drift = 0;
		for (let k = 0; k < session.points.length; k++) {
			const pulse = session.controls[k * 3], trim = session.controls[k * 3 + 1], damping = session.controls[k * 3 + 2];
			// a zero pulse would be a dummy knob and would let a single move win a whole sector
			pulse.solution = integer(1, 6) * (random() < .5 ? -1 : 1);
			trim.solution = integer(4, 7) * (drift > 0 ? -1 : drift < 0 ? 1 : random() < .5 ? -1 : 1);
			drift += trim.solution;
			damping.solution = k ? integer(5, 9) : 0;
			pulse.value = pulse.solution; trim.value = trim.solution; damping.value = damping.solution;
		}
	}
	function create(seed, options) {
		const session = playground1b.create(seed, options);
		const random = mulberry32((seed ^ 0x410d5a17) >>> 0);
		const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
		let best = null;
		for (let attempt = 0; attempt < FLIGHT_GATE_TRIES; attempt++) {
			roll(session, integer, random);
			session.availability = flightAvailability(seed, attempt, session.points.length);
			for (let k = 0; k < session.points.length; k++) for (let type = 0; type < 3; type++) {
				const item = session.controls[k * 3 + type];
				if (!session.availability[k * 4 + type]) { item.solution = 0; item.value = 0; }
			}
			playground1b.evaluate(session);
			session.target.set(session.result);
			for (const item of session.controls) item.value = 0;
			playground1b.evaluate(session);
			const misses = flightGate(session);
			if (!best || misses < best.misses)
				best = { misses, availability: session.availability, solutions: session.controls.map(item => item.solution), target: Float64Array.from(session.target) };
			if (!best.misses) break;
		}
		session.availability = best.availability;
		session.controls.forEach((item, i) => { item.solution = best.solutions[i]; item.value = 0; });
		session.target.set(best.target);
		playground1b.evaluate(session);
		return session;
	}
	return { create, evaluate: playground1b.evaluate };
}

if (typeof module !== 'undefined') module.exports = { flightMission };
