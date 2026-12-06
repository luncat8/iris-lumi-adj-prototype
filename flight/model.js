// owns: flight corridor scenario, trial feedback and checkpoint progression
// edit for: mission generation, availability, assist and redo rules

// rolled once per route so each story point offers a different toolset: trim opens at
// point 2, damper at point 4, and the odds leave some points without a tool or minigame
function flightAvailability(seed, count) {
	const random = mulberry32((seed ^ 0x2b9e71d3) >>> 0);
	const odds = [.9, .7, .6, .3], opens = [0, 1, 3, 0];
	const matrix = new Uint8Array(count * 4);
	for (let k = 0; k < count; k++) for (let kind = 0; kind < 4; kind++)
		matrix[k * 4 + kind] = k >= opens[kind] && random() < odds[kind] ? 1 : 0;
	return matrix;
}

function flightMission(engine, seed = 81273) {
	const count = 8, scores = new Float64Array(count), sealed = new Uint8Array(count), arrival = new Float64Array(2);
	const entry = new Int16Array(3), orig = new Int16Array(6), best = new Int16Array(6);
	const scratch = {}, scratchPrev = {}, minigame = new Uint8Array(count);
	let session, sector, finished, undoType, undoValue;
	function reading(index, out) {
		const start = session.points[index], end = index + 1 < count ? session.points[index + 1] : session.N;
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
	function create(seed, options) {
		const session = playground1b.create(seed, options);
		const random = mulberry32((seed ^ 0x410d5a17) >>> 0);
		const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
		let drift = 0;
		for (let k = 0; k < session.points.length; k++) {
			const pulse = session.controls[k * 3], trim = session.controls[k * 3 + 1], damping = session.controls[k * 3 + 2];
			pulse.solution = integer(-6, 6);
			trim.solution = integer(4, 7) * (drift > 0 ? -1 : drift < 0 ? 1 : random() < .5 ? -1 : 1);
			drift += trim.solution;
			damping.solution = k ? integer(5, 9) : 0;
			pulse.value = pulse.solution; trim.value = trim.solution; damping.value = damping.solution;
		}
		// the corridor is generated from the online tools only, so locked points stay reachable;
		// every control stays engine-enabled so offline values the helper sets survive evaluation
		session.availability = flightAvailability(seed, session.points.length);
		for (let k = 0; k < session.points.length; k++) for (let type = 0; type < 3; type++) {
			const item = session.controls[k * 3 + type];
			if (!session.availability[k * 4 + type]) { item.solution = 0; item.value = 0; }
		}
		playground1b.evaluate(session);
		session.target.set(session.result);
		for (const item of session.controls) item.value = 0;
		playground1b.evaluate(session);
		return session;
	}
	return { create, evaluate: playground1b.evaluate };
}

if (typeof module !== 'undefined') module.exports = { flightMission };
