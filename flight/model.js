// owns: flight corridor scenario, trial feedback and checkpoint progression
// edit for: mission generation, trajectory scoring and redo rules

function flightMission(engine, seed = 81273) {
	const count = 8, records = new Float64Array(count), arrival = new Float64Array(2);
	const entry = new Int16Array(3), scratch = {};
	let session, sector, frontier, finished, undoType, undoValue;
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
	function control(type) { return session.controls[sector * 3 + type]; }
	function remember() {
		for (let type = 0; type < 3; type++) entry[type] = control(type).value;
		arrival[0] = reading(sector, scratch).score;
		arrival[1] = sector + 1 < count ? reading(sector + 1, scratch).score : 0;
		undoType = -1;
	}
	function restart(nextSeed = seed) {
		seed = nextSeed;
		session = engine.create(seed, { points: count, stage: 3, task: 'curve', subpoints: false });
		sector = 0; frontier = 0; finished = false; records.fill(-1); remember();
	}
	function invalidate() { records.fill(-1, sector); finished = false; }
	function set(type, value) {
		if (finished || !Number.isInteger(type) || type < 0 || type > 2 || !Number.isFinite(value)) return;
		const item = control(type), next = Math.max(item.min, Math.min(item.max, Math.round(value)));
		if (item.value === next) return;
		undoType = type; undoValue = item.value; item.value = next;
		invalidate(); engine.evaluate(session);
	}
	function undo() {
		if (finished || undoType < 0) return;
		control(undoType).value = undoValue; undoType = -1;
		invalidate(); engine.evaluate(session);
	}
	function reset() {
		if (finished) return;
		for (let type = 0; type < 3; type++) control(type).value = entry[type];
		undoType = -1; invalidate(); engine.evaluate(session);
	}
	function commit() { if (!finished) records[sector] = reading(sector, scratch).score; }
	function advance() {
		if (finished || records[sector] < 0) return;
		if (sector === count - 1) { finished = records.every(value => value >= 0); return; }
		sector++; frontier = Math.max(frontier, sector); remember();
	}
	function canBack() { return sector > 0 && sector >= frontier; }
	function back() {
		if (!canBack()) return;
		sector--; invalidate(); remember();
	}
	function total() { let sum = 0; for (const score of records) if (score >= 0) sum += score; return sum; }
	restart();
	return { count, records, arrival, reading, control, set, undo, reset, commit, advance, back, canBack, total, restart,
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
		playground1b.evaluate(session);
		session.target.set(session.result);
		for (const item of session.controls) item.value = 0;
		playground1b.evaluate(session);
		return session;
	}
	return { create, evaluate: playground1b.evaluate };
}

if (typeof module !== 'undefined') module.exports = { flightMission };
