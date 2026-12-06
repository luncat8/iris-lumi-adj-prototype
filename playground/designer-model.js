// owns: slider capture, designer locks and bounded constraint-preserving tuning
// edit for: tunable fields, candidate policy and target acceptance

function playgroundDesignerModel() {
	const math = typeof module !== 'undefined' && module.exports ? require('./designer.js') : playgroundDesigner();
	const fields = ['a', 'b', 'c', 'second', 'minigame', 'quality'];
	function capture(snapshot) {
		if (snapshot.engine !== '1-b') throw new Error('Designer supports the 1-b engine. Select it in the lab first.');
		const K = snapshot.points.length;
		const design = { engine: '1-b', points: K, seed: snapshot.seed, task: snapshot.task,
			preset: { a: [], b: [], mg: [] }, second: [], unlock: { bFrom: 0, cFrom: 0 },
			target: { difficulty: 0.55, band: 0.15, balance: true }, locks: {} };
		for (const field of fields) design.locks[field] = new Array(K).fill(field === 'a' || field === 'minigame');
		for (let k = 0; k < K; k++) {
			const row = snapshot.controls.filter(c => c.x === snapshot.points[k]);
			const value = t => row.find(c => c.type === t);
			design.preset.a.push(value(0).value);
			design.preset.b.push(value(1).enabled ? value(1).value : 0);
			design.second.push(value(1).enabled);
			design.preset.mg.push({ open: value(2).enabled, strength: value(2).enabled ? value(2).value : 0, solve: snapshot.quality?.[k] ?? 0.7 });
		}
		return design;
	}
	function get(d, key, k) {
		if (key === 'a' || key === 'b') return d.preset[key][k];
		if (key === 'second') return d.second[k];
		return d.preset.mg[k][{ c: 'strength', minigame: 'open', quality: 'solve' }[key]];
	}
	function set(d, key, k, value) {
		if (key === 'a' || key === 'b') d.preset[key][k] = value;
		else if (key === 'second') d.second[k] = value;
		else d.preset.mg[k][{ c: 'strength', minigame: 'open', quality: 'solve' }[key]] = value;
	}
	function legal(d) {
		const available = math.availability(d), p = math.effectiveParams(d.preset);
		return ['a', 'b', 'c'].every((key, type) => p[key].every((v, k) => !v || available.open(k, type)));
	}
	function inspect(d, proof = true) {
		const level = math.makeLevelFromPreset(d);
		return math.analyze(level, d, { proof });
	}
	function loss(d, a) {
		if (!a.prescribedLegal) return Infinity;
		const t = d.target;
		const distance = Math.max(0, Math.abs(a.difficulty - t.difficulty) - t.band);
		const deficit = t.balance ? Math.max(0, math.CFG.MIN_GAP - a.only1max) + Math.max(0, math.CFG.MIN_GAP - a.only12max) : 0;
		return distance + deficit;
	}
	function candidates(d) {
		const list = [];
		// Wave and later filter need a joint proposal when both start at zero; either alone
		// may leave the score flat and trap a coordinate-only search on the initial draft.
		for (let k = 0; k < d.points - 1; k++) {
			if (d.locks.b[k] || !d.second[k]) continue;
			const j = d.preset.mg.findIndex((m, i) => i > k && m.open && !d.locks.c[i]);
			if (j < 0) continue;
			for (const wave of [-3, 3]) for (const strength of [3, 6, 9]) {
				const next = math.cloneDesign(d);
				next.preset.b[k] = wave; next.preset.mg[j].strength = strength;
				if (legal(next)) list.push(next);
			}
		}
		for (let k = 0; k < d.points; k++) for (const key of fields) {
			if (d.locks[key][k]) continue;
			const current = get(d, key, k);
			const values = typeof current === 'boolean' ? [!current] : [current - (key === 'quality' ? 0.2 : 1), current + (key === 'quality' ? 0.2 : 1)];
			for (let value of values) {
				value = typeof value === 'number' ? Math.round(value * 100) / 100 : value;
				const lo = key === 'a' || key === 'b' ? -9 : 0, hi = key === 'quality' ? 1 : 9;
				if (typeof value === 'number' && (value < lo || value > hi)) continue;
				const next = math.cloneDesign(d);
				set(next, key, k, value);
				if (key === 'second' && !value && !d.locks.b[k]) set(next, 'b', k, 0);
				if (legal(next)) list.push(next);
			}
		}
		return list;
	}
	function changes(before, after) {
		const out = [];
		for (const key of fields) for (let k = 0; k < before.points; k++) {
			const from = get(before, key, k), to = get(after, key, k);
			if (from !== to) out.push({ key, point: k + 1, from, to });
		}
		return out;
	}
	async function tune(input, yieldControl = () => Promise.resolve(), budget = 320) {
		math.validateDesign(input);
		if (!Number.isFinite(input.target.difficulty) || input.target.difficulty < 0 || input.target.difficulty > 1 || !Number.isFinite(input.target.band) || input.target.band < 0 || input.target.band > 1) throw new Error('target difficulty and band must be within 0..1');
		for (const key of fields) {
			if (input.locks[key]?.length !== input.points || !input.locks[key].every(v => typeof v === 'boolean')) throw new Error('Every field requires one boolean lock per scene');
		}
		let best = math.cloneDesign(input), analysis = inspect(best, false), score = loss(best, analysis);
		let evaluations = 0;
		const seen = new Set([JSON.stringify(best)]);
		while (score > 1e-9 && evaluations < budget) {
			let winner = null, winnerAnalysis = null, winnerScore = score;
			for (const next of candidates(best)) {
				if (evaluations >= budget) break;
				const signature = JSON.stringify(next);
				if (seen.has(signature)) continue;
				seen.add(signature);
				await yieldControl(evaluations, budget);
				const a = inspect(next, false), value = loss(next, a);
				evaluations++;
				if (value >= winnerScore - 1e-9) continue;
				winner = next; winnerAnalysis = a; winnerScore = value;
				if (value < 1e-9) break;
			}
			if (!winner) break;
			best = winner; analysis = winnerAnalysis; score = winnerScore;
		}
		const final = inspect(best);
		const certified = [final.proof1, final.proof12].every(p => p.complete && !p.found);
		const met = score < 1e-9 && (!best.target.balance || certified);
		return { design: best, analysis: final, evaluations, changes: changes(input, best), met,
			reason: met ? 'Solver difficulty target met' : 'Targets not met or balance not certified within locks and bounded search; not proof of infeasibility' };
	}
	return { math, fields, capture, get, set, legal, inspect, loss, tune, changes };
}

if (typeof module !== 'undefined' && module.exports) module.exports = playgroundDesignerModel;
