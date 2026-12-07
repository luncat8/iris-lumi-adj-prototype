// owns: adapter to the real 1-b math, current-target evidence and availability-aware search
// edit for: 1-b session mapping, proof scope, constrained fitting

const playground1b = {
	id: '1-b', title: '1-b · Growing wave + filter',
	description: '1st Impulse with a lasting tail · 2nd Slope + self-growing wave · 3rd Filters incoming waves, not the trend',
	influenceLabels: ['1st Impulse', '2nd Unfiltered wave + trend', '3rd Filter correction'],
	capabilities: { stages: true, tasks: ['curve', 'line'], pointCounts: [8, 12, 16, 24], subpoints: true, human: true },
	create: playground1bCreate, evaluate: playground1bEvaluate, fit: playground1bFit,
};

function playground1bCreate(seed, options) {
	if (options.designer) return playgroundDesignerSession({ ...options.designer, seed });
	const native = makeLevel(seed, options.points, options.stage, options.task);
	const eligible = new Uint8Array(native.K).fill(options.stage >= 3 ? 1 : 0);
	const filters = options.subpoints ? playgroundSubpoints(seed, eligible) : eligible;
	const witness = cloneParams(native.sol);
	for (let k = 0; k < native.K; k++) if (!filters[k]) witness.c[k] = 0;
	const witnessSim = simulate(witness, native.K);
	const base = Float64Array.from(native.base);
	const target = Float64Array.from(native.target);
	for (let n = 0; n < native.N; n++) {
		if (options.task === 'line') base[n] = target[n] - witnessSim.g[n];
		else target[n] = base[n] + witnessSim.g[n];
	}
	const controls = [];
	const points = new Uint16Array(native.K);
	const names = ['Impulse', 'Wave', 'Filter'];
	const keys = ['a', 'b', 'c'];
	const maxima = [CFG.A_MAX, CFG.B_MAX, CFG.C_MAX];
	for (let k = 0; k < native.K; k++) {
		points[k] = k * CFG.S;
		for (let type = 0; type < 3; type++) controls.push({
			id: `${keys[type]}-${k}`, type, x: points[k], name: names[type],
			min: type === 2 ? 0 : -maxima[type], max: maxima[type], step: 1,
			enabled: type < options.stage && (type !== 2 || !!filters[k]),
			value: 0, solution: witness[keys[type]][k],
		});
	}
	const s = {
		N: native.N, base, target, result: new Float64Array(native.N),
		influence: [new Float64Array(native.N), new Float64Array(native.N), new Float64Array(native.N)],
		tolerance: CFG.TOL, controls, points, evidence: null,
		native: { K: native.K, seed, params: zeroParams(native.K), effect: new Float64Array(native.N),
			goal: Float64Array.from(witnessSim.g), buffer: new Float64Array(native.N) },
	};
	const proof1 = options.subpoints ? prove(s.native.goal, native.K, { a: true, b: false, c: false }, CFG.MIN_GAP) : native.proof1;
	const proof12 = options.subpoints ? prove(s.native.goal, native.K, { a: true, b: true, c: false }, CFG.MIN_GAP) : native.proof12;
	s.evidence = playground1bEvidence(proof1, proof12);
	playground1bEvaluate(s);
	return s;
}

function playground1bEvidence(only1, pair12) {
	const status = proof => !proof.complete ? 'unknown (search capped)' : proof.found ? 'solution found' : 'impossible';
	const rejected = only1.complete && !only1.found && pair12.complete && !pair12.found;
	return {
		kind: rejected ? 'exhaustive' : 'witness',
		title: rejected ? '1st and 1st+2nd ruled out' : 'Known reachable target',
		detail: `Exhaustive integer search, max |Δ| < ${CFG.MIN_GAP}: 1st ${status(only1)}; 1st+2nd ${status(pair12)}. ` +
			`Win tolerance: ${CFG.TOL}. A stored witness reaches the target. Other pairs and uniqueness are not proved.`,
	};
}

function playground1bEvaluate(s) {
	const p = s.native.params;
	for (const control of s.controls) if (!control.enabled) control.value = 0;
	for (let k = 0; k < s.points.length; k++) {
		p.a[k] = s.controls[k * 3].value;
		p.b[k] = s.controls[k * 3 + 1].value;
		p.c[k] = s.controls[k * 3 + 2].value;
	}
	core(p, s.native.K, s.N, s.native.effect, s.influence[0], s.influence[1], s.influence[2]);
	for (let n = 0; n < s.N; n++) s.result[n] = s.base[n] + s.native.effect[n];
}

// Typical-player 1-b playthrough, owned by the adapter (the other engines each own
// theirs). The 3rd control emulates a minigame: it is not guaranteed to resolve exactly,
// so a seeded share of 3rd controls "miss" and settle just above tolerance, leaving a
// bounded residual — the 3rd is then not solved to 100% across seeds (deferred TODO).
const PLAYGROUND_HUMAN_BACK_BAR = 3 * CFG.TOL; // step back only on larger errors (less often)
const PLAYGROUND_MINIGAME_MISS = 0.3;           // share of 3rd controls whose minigame is missed

function playground1bSegMax(p, K, gStar, buf, n0, n1) {
	core(p, K, n1, buf);
	let mx = 0;
	for (let n = n0; n < n1; n++) mx = Math.max(mx, Math.abs(buf[n] - gStar[n]));
	return mx;
}

// Outward single-control search. When exact, satisfice (stop within tolerance); when a
// 3rd minigame miss, skip exact solves and settle at the closest value above tolerance.
function playground1bHumanPick(p, k, key, lo, hi, K, gStar, buf, n0, n1, exact) {
	const cur = p[key][k], span = hi - lo;
	let best = Infinity, bestV = cur;
	let residMx = Infinity, residV = cur;
	for (let d = 0; d <= span; d++) {
		for (let sign = 1; sign >= -1; sign -= 2) {
			if (d === 0 && sign < 0) continue;
			const v = cur + sign * d;
			if (v < lo || v > hi) continue;
			p[key][k] = v;
			core(p, K, n1, buf);
			let sum = 0, mx = 0;
			for (let n = n0; n < n1; n++) {
				const err = Math.abs(buf[n] - gStar[n]);
				if (err > mx) mx = err;
				sum += err * err;
			}
			if (mx <= CFG.TOL) {
				if (exact) { p[key][k] = v; return; }
				continue;
			}
			const sc = sum + 1e-6 * d;
			if (sc < best) { best = sc; bestV = v; }
			if (mx < residMx) { residMx = mx; residV = v; }
		}
	}
	p[key][k] = exact ? bestV : residV;
}

function playground1bHumanPass(p, k, K, gStar, buf, open, miss3, nEnd) {
	const n0 = k * CFG.S, n1 = nEnd || (n0 + CFG.S);
	if (open(k, 'a')) playground1bHumanPick(p, k, 'a', -CFG.A_MAX, CFG.A_MAX, K, gStar, buf, n0, n0 + 1, true);
	if (playground1bSegMax(p, K, gStar, buf, n0, n1) <= CFG.TOL) return;
	if (open(k, 'b')) playground1bHumanPick(p, k, 'b', -CFG.B_MAX, CFG.B_MAX, K, gStar, buf, n0 + 1, n1, true);
	if (playground1bSegMax(p, K, gStar, buf, n0, n1) <= CFG.TOL) return;
	if (open(k, 'c')) {
		const prevC = p.c[k];
		playground1bHumanPick(p, k, 'c', 0, CFG.C_MAX, K, gStar, buf, n0 + 1, n1, !miss3);
		if (p.c[k] !== prevC && open(k, 'a')) playground1bHumanPick(p, k, 'a', -CFG.A_MAX, CFG.A_MAX, K, gStar, buf, n0, n0 + 1, true);
	}
}

function playground1bHumanStep(p, k, K, gStar, buf, open, miss3) {
	const n0 = k * CFG.S, n1 = n0 + CFG.S;
	if (playground1bSegMax(p, K, gStar, buf, n0, n1) <= CFG.TOL) return;
	playground1bHumanPass(p, k, K, gStar, buf, open, miss3);
	if (playground1bSegMax(p, K, gStar, buf, n0, n1) <= CFG.TOL) return;
	playground1bHumanPass(p, k, K, gStar, buf, open, miss3);
	if (playground1bSegMax(p, K, gStar, buf, n0, n1) >= PLAYGROUND_HUMAN_BACK_BAR && k > 0) {
		playground1bHumanPass(p, k - 1, K, gStar, buf, open, miss3, n1);
		playground1bHumanPass(p, k, K, gStar, buf, open, miss3);
	}
}

// Deterministic per-(seed, point) minigame outcome: ~PLAYGROUND_MINIGAME_MISS of the
// 3rd controls miss. Same seed and fit order always yield the same misses.
function playground1bMiss3(seed, k) {
	let h = (seed ^ 0x9e3779b9) >>> 0;
	h = Math.imul(h ^ k, 2654435761) >>> 0;
	h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
	h = (h ^ (h >>> 13)) >>> 0;
	return (h % 1000) / 1000 < PLAYGROUND_MINIGAME_MISS;
}

async function playground1bHumanFit(s, mask, yieldControl, p, keys, use) {
	const K = s.native.K, gStar = s.native.goal, buf = s.native.buffer;
	const seed = s.native.seed >>> 0;
	const idx = { a: 0, b: 1, c: 2 };
	const open = (k, key) => use[key] && s.controls[k * 3 + idx[key]].enabled;
	for (let k = 0; k < K; k++) {
		const miss3 = use.c && s.controls[k * 3 + 2].enabled && playground1bMiss3(seed, k);
		playground1bHumanStep(p, k, K, gStar, buf, open, miss3);
		if (yieldControl) await yieldControl();
	}
	for (let k = 0; k < K; k++) for (let type = 0; type < 3; type++) s.controls[k * 3 + type].value = p[keys[type]][k];
}

async function playground1bFit(s, mask, strategy, yieldControl) {
	if (s.designer) return playgroundDesignerFit(s, mask, strategy, yieldControl);
	const use = { a: !!(mask & 1), b: !!(mask & 2), c: !!(mask & 4) };
	const p = zeroParams(s.native.K);
	const keys = ['a', 'b', 'c'];
	if (strategy === 'human') {
		await playground1bHumanFit(s, mask, yieldControl, p, keys, use);
		return;
	}
	const choices = ranges(use);
	const zero = [0];
	const score = (start, end) => sse(p, s.native.K, s.native.goal, s.native.buffer, start, end);
	for (let k = 0; k < s.native.K; k++) {
		const aValues = s.controls[k * 3].enabled ? choices.a : zero;
		const bValues = s.controls[k * 3 + 1].enabled ? choices.b : zero;
		const cValues = s.controls[k * 3 + 2].enabled ? choices.c : zero;
		let best = Infinity, aBest = 0, bBest = 0, cBest = 0;
		for (const a of aValues) for (const b of bValues) for (const c of cValues) {
			p.a[k] = a; p.b[k] = b; p.c[k] = c;
			const error = score(k * CFG.S, (k + 1) * CFG.S);
			if (error >= best - 1e-12) continue;
			best = error; aBest = a; bBest = b; cBest = c;
		}
		p.a[k] = aBest; p.b[k] = bBest; p.c[k] = cBest;
		if (yieldControl) await yieldControl();
	}
	let best = score(0, s.N);
	for (let sweep = 0; sweep < 16; sweep++) {
		let improved = false;
		for (let k = 0; k < s.native.K; k++) for (let type = 0; type < 3; type++) {
			if (!s.controls[k * 3 + type].enabled || !(mask & (1 << type))) continue;
			const key = keys[type];
			let keep = p[key][k];
			for (const value of choices[key]) {
				p[key][k] = value;
				const error = score(0, s.N);
				if (error >= best - 1e-12) continue;
				best = error; keep = value; improved = true;
			}
			p[key][k] = keep;
		}
		if (yieldControl) await yieldControl();
		if (!improved) break;
	}
	for (let k = 0; k < s.native.K; k++) for (let type = 0; type < 3; type++) s.controls[k * 3 + type].value = p[keys[type]][k];
}

if (typeof module !== 'undefined') module.exports = { playground1b, playground1bEvidence };
