// owns: gold-run progression, recovery scoring and reversible station trials
// edit for: game rules, downstream forecasts, wash records and completion

const goldRecoveryScale = 0.5;

function goldRunModel(engine, seed = 20261205) {
	const count = 8;
	let session, station, frontier, finished, undoType, undoValue;
	const entryCatch = new Float64Array(2);
	const records = new Float64Array(count);
	const entry = new Int16Array(3);
	function remember() {
		for (let type = 0; type < 3; type++) entry[type] = control(type).value;
		entryCatch[0] = measure(station, washMeasure).grams;
		entryCatch[1] = station + 1 < count ? measure(station + 1, washMeasure).grams : 0;
		undoType = -1;
	}
	function control(type) {
		return session.controls[station * 3 + type];
	}
	function restart(nextSeed = seed) {
		seed = nextSeed;
		session = engine.create(seed, { points: count, stage: 3, task: 'curve', subpoints: false });
		station = 0; frontier = 0; finished = false;
		records.fill(-1);
		remember();
	}
	function invalidate() {
		records.fill(-1, station);
		finished = false;
	}
	function set(type, value) {
		if (finished || !Number.isInteger(type) || type < 0 || type > 2 || !Number.isFinite(value)) return;
		const item = control(type);
		const next = Math.max(item.min, Math.min(item.max, Math.round(value)));
		if (item.value === next) return;
		undoType = type; undoValue = item.value;
		item.value = next;
		invalidate();
		engine.evaluate(session);
	}
	function undo() {
		if (finished || undoType < 0) return;
		control(undoType).value = undoValue;
		undoType = -1;
		invalidate();
		engine.evaluate(session);
	}
	function restore() {
		if (finished) return;
		for (let type = 0; type < 3; type++) control(type).value = entry[type];
		undoType = -1;
		invalidate();
		engine.evaluate(session);
	}
	function measure(k, out) {
		const start = session.points[k];
		const end = k + 1 < count ? session.points[k + 1] : session.N;
		let sum = 0, bias = 0;
		for (let n = start; n < end; n++) {
			const delta = session.result[n] - session.target[n];
			sum += delta * delta; bias += delta;
		}
		out.rms = Math.sqrt(sum / (end - start));
		out.bias = bias / (end - start);
		out.recovery = 1 / (1 + (out.rms / goldRecoveryScale) ** 2);
		out.grams = 10 * out.recovery;
		return out;
	}
	const washMeasure = { rms: 0, bias: 0, recovery: 0, grams: 0 };
	function wash() {
		if (finished) return;
		records[station] = measure(station, washMeasure).grams;
	}
	function advance() {
		if (finished || records[station] < 0) return;
		if (station === count - 1) {
			finished = records.every(value => value >= 0);
			return;
		}
		station++;
		frontier = Math.max(frontier, station);
		remember();
	}
	function canBack() {
		return station > 0 && station >= frontier;
	}
	function back() {
		if (!canBack()) return;
		station--; finished = false;
		invalidate();
		remember();
	}
	function total() {
		let sum = 0;
		for (const value of records) if (value >= 0) sum += value;
		return sum;
	}
	restart();
	return {
		get session() { return session; }, get station() { return station; },
		get seed() { return seed; }, get finished() { return finished; },
		get canUndo() { return !finished && undoType >= 0; },
		count, records, entryCatch, control, set, undo, restore, measure, wash, advance, back, canBack, total, restart,
	};
}

if (typeof module !== 'undefined') module.exports = { goldRunModel, goldRecoveryScale };
