// owns: adapter to the real 1-a math, native heuristic evidence and stepped fitting
// edit for: 1-a session mapping, evidence wording, search strategy

const playground1a = {
	id: '1-a', title: '1-a · Impulse + wave + stabilizer',
	description: '1st Impulse decays to a lasting 10% tail · 2nd Trend + wave growing into the future · 3rd Stabilizer holds the accumulated shift',
	influenceLabels: ['1st Impulse', '2nd Trend + growing wave', '3rd Stabilizer correction'],
	capabilities: { stages: false, tasks: ['curve'], pointCounts: [12], subpoints: true, human: true },
	create: playground1aCreate, evaluate: playground1aEvaluate, fit: playground1aFit,
};

const playground1aKeys = ['v1', 'v2', 's'];
const playground1aNames = ['Impulse', 'Wave', 'Stabilizer'];
const playground1aW1 = Float64Array.from({ length: N }, (_, d) => w1(d));
const playground1aW2 = Float64Array.from({ length: N }, (_, d) => w2(d));

function playground1aSteps(range) {
	const list = [];
	for (let i = 0; i <= Math.round((range.max - range.min) / range.step); i++) list.push(snapTo(range.min + i * range.step, range.step));
	return list;
}

function playground1aEvidence(checks) {
	const gate = value => value > R1.max + 1e-9;
	const num = value => value.toFixed(2);
	const detail = `1st alone, exact unique solve: needs max |v1| ${num(checks.only1.bestMaxAbs)} beyond ±${R1.max} → ${gate(checks.only1.bestMaxAbs) ? 'rejected' : 'not rejected'}. ` +
		`1st+2nd, heuristic descent: best ${num(checks.only12.bestMaxAbs)} → ${gate(checks.only12.bestMaxAbs) ? 'rejected heuristically, not exhaustive' : 'not rejected'}. ` +
		`1st+3rd, sampled stabilizer patterns: best ${num(checks.only13.bestMaxAbs)} → ${gate(checks.only13.bestMaxAbs) ? 'rejected heuristically, not exhaustive' : 'not rejected'}. ` +
		(checks.degraded ? 'Generator acceptance gate unmet (best attempt). ' : '') +
		'A stored witness reaches the target; uniqueness and other pairs are not proved.';
	return { kind: 'witness', title: 'Reachable target, heuristic checks', detail };
}

function playground1aChecks(seed, base, target, witness) {
	const rng = mulberry32((seed ^ 0x1af3e5d7) >>> 0);
	return {
		only1: checkOnly1(target, base), only12: checkOnly12(target, base, witness, rng),
		only13: checkOnly13(target, base, rng), degraded: false,
	};
}

function playground1aCreate(seed, options) {
	const puzzle = generatePuzzle(seed);
	const eligible = new Uint8Array(N).fill(1);
	const filters = options.subpoints ? playgroundSubpoints(seed, eligible) : eligible;
	const witness = { v1: Array.from(puzzle.solution.v1), v2: Array.from(puzzle.solution.v2), s: Array.from(puzzle.solution.s) };
	for (let k = 0; k < N; k++) if (!filters[k]) witness.s[k] = 0;
	const base = Float64Array.from(puzzle.initial);
	// native generator rounds targets to 0.001; keep that grid so its own checks stay valid
	const target = Float64Array.from(evaluate(witness, base).result, clean);
	const controls = [];
	const points = new Uint16Array(N);
	const ranges = [R1, R2, R3];
	for (let k = 0; k < N; k++) {
		points[k] = k;
		for (let type = 0; type < 3; type++) controls.push({
			id: `${playground1aKeys[type]}-${k}`, type, x: k, name: playground1aNames[type],
			min: ranges[type].min, max: ranges[type].max, step: ranges[type].step,
			enabled: type < 2 || !!filters[k], value: 0, solution: witness[playground1aKeys[type]][k],
		});
	}
	const s = {
		N, base, target, result: new Float64Array(N),
		influence: [new Float64Array(N), new Float64Array(N), new Float64Array(N)],
		tolerance: TOL, controls, points, evidence: null,
		native: {
			params: { v1: new Float64Array(N), v2: new Float64Array(N), s: new Float64Array(N) },
			build: { v1: new Float64Array(N), v2: new Float64Array(N), s: new Float64Array(N) },
			probe: { v1: new Float64Array(N), v2: new Float64Array(N), s: new Float64Array(N) },
			shift: new Float64Array(N),
		},
	};
	s.evidence = options.subpoints ? playground1aEvidence(playground1aChecks(seed, base, target, witness))
		: playground1aEvidence({ only1: puzzle.checks.only1, only12: puzzle.checks.only12, only13: puzzle.checks.only13, degraded: puzzle.degraded });
	playground1aEvaluate(s);
	return s;
}

function playground1aEvaluate(s) {
	const p = s.native.params;
	for (const control of s.controls) if (!control.enabled) control.value = 0;
	for (let k = 0; k < s.points.length; k++) {
		p.v1[k] = s.controls[k * 3].value;
		p.v2[k] = s.controls[k * 3 + 1].value;
		p.s[k] = s.controls[k * 3 + 2].value;
	}
	const sim = evaluate(p, s.base);
	for (let n = 0; n < s.N; n++) {
		s.result[n] = sim.result[n];
		s.influence[0][n] = sim.c1[n];
		s.influence[1][n] = sim.c2[n];
		s.influence[2][n] = sim.c3[n];
	}
}

function playground1aSim(s, p, rederiveFrom, mask) {
	const shift = s.native.shift;
	shift.fill(0);
	for (let i = 0; i < s.N; i++) {
		const a2 = p.v2[i];
		if (a2 !== 0) for (let x = i + 1; x < s.N; x++) shift[x] += a2 * playground1aW2[x - i];
		if (i >= rederiveFrom && (mask & 1)) {
			const need = s.target[i] - s.base[i] - shift[i];
			p.v1[i] = s.controls[i * 3].enabled ? Math.max(R1.min, Math.min(R1.max, snapTo(need, R1.step))) : 0;
		}
		const a1 = p.v1[i];
		if (a1 !== 0) for (let x = i; x < s.N; x++) shift[x] += a1 * playground1aW1[x - i];
		const st = p.s[i];
		if (st > 0) {
			const hold = shift[i];
			for (let x = i + 1; x < s.N; x++) shift[x] = (1 - st) * shift[x] + st * hold;
		}
	}
	let sum = 0;
	for (let n = 0; n < s.N; n++) {
		const d = s.base[n] + shift[n] - s.target[n];
		sum += d * d;
	}
	return sum;
}

function playground1aMaxErr(s, p, from, to) {
	playground1aSim(s, p, s.N, 0);
	const shift = s.native.shift;
	let mx = 0;
	for (let n = from; n < to; n++) mx = Math.max(mx, Math.abs(s.base[n] + shift[n] - s.target[n]));
	return mx;
}

function playground1aHumanPick(s, p, j, type, list, from, to) {
	if (from >= s.N || playground1aMaxErr(s, p, from, to) <= s.tolerance) return;
	const key = playground1aKeys[type], cur = p[key][j], shift = s.native.shift;
	let k0 = 0;
	for (let i = 0; i < list.length; i++) if (Math.abs(list[i] - cur) < Math.abs(list[k0] - cur)) k0 = i;
	let best = Infinity, bestV = cur;
	for (let d = 0; d < list.length; d++) {
		for (let sign = 1; sign >= -1; sign -= 2) {
			if (d === 0 && sign < 0) continue;
			const k = k0 + sign * d;
			if (k < 0 || k >= list.length) continue;
			p[key][j] = list[k];
			playground1aSim(s, p, s.N, 0);
			let sum = 0, mx = 0;
			for (let n = from; n < to; n++) {
				const err = Math.abs(s.base[n] + shift[n] - s.target[n]);
				if (err > mx) mx = err;
				sum += err * err;
			}
			if (mx <= s.tolerance) return;
			const sc = sum + 1e-6 * d;
			if (sc < best) { best = sc; bestV = list[k]; }
		}
	}
	p[key][j] = bestV;
}

function playground1aHumanPass(s, p, j, mask, lists, toOverride) {
	for (let type = 0; type < 3; type++) {
		if (!(mask & (1 << type)) || !s.controls[j * 3 + type].enabled) continue;
		const from = toOverride ? j : (type === 0 ? j : j + 1);
		const to = toOverride || (from + 1);
		if (to <= s.N) playground1aHumanPick(s, p, j, type, lists[type], from, to);
	}
}

async function playground1aFit(s, mask, strategy, yieldControl) {
	const K = s.points.length;
	const build = s.native.build, probe = s.native.probe;
	build.v1.fill(0); build.v2.fill(0); build.s.fill(0);
	const lists = [playground1aSteps(R1), playground1aSteps(R2), playground1aSteps(R3)];
	if (strategy === 'human') {
		for (let j = 0; j < K; j++) {
			if (yieldControl) await yieldControl();
			playground1aHumanPass(s, build, j, mask, lists, 0);
			if (playground1aMaxErr(s, build, j, j + 1) > s.tolerance) playground1aHumanPass(s, build, j, mask, lists, 0);
			if (playground1aMaxErr(s, build, j, j + 1) >= 2 * s.tolerance && j > 0) {
				playground1aHumanPass(s, build, j - 1, mask, lists, j + 1);
				playground1aHumanPass(s, build, j, mask, lists, 0);
			}
		}
		for (let k = 0; k < K; k++) for (let type = 0; type < 3; type++) s.controls[k * 3 + type].value = build[playground1aKeys[type]][k];
		return;
	}
	// left to right: 1st is the engine's own 1:1 kernel at its point, given the prefix state
	for (let j = 0; j < K; j++) {
		if (yieldControl) await yieldControl();
		for (const key of playground1aKeys) {
			probe[key].set(build[key]);
			probe[key].fill(0, j);
		}
		playground1aSim(s, probe, s.N, 0);
		const need = s.target[j] - s.base[j] - s.native.shift[j];
		const v1 = mask & 1 && s.controls[j * 3].enabled ? Math.max(R1.min, Math.min(R1.max, snapTo(need, R1.step))) : 0;
		const waves = mask & 2 && s.controls[j * 3 + 1].enabled ? lists[1] : [0];
		const holds = mask & 4 && s.controls[j * 3 + 2].enabled ? lists[2] : [0];
		let best = Infinity;
		for (const wave of waves) for (const hold of holds) {
			probe.v1[j] = v1; probe.v2[j] = wave; probe.s[j] = hold;
			const score = playground1aSim(s, probe, s.N, 0);
			if (score >= best - 1e-12) continue;
			best = score; build.v1[j] = v1; build.v2[j] = wave; build.s[j] = hold;
		}
	}
	// float grid: re-derive downstream 1st impulses when testing 2nd/3rd moves
	for (let sweep = 0; sweep < 16; sweep++) {
		if (yieldControl) await yieldControl();
		let improved = false;
		for (let j = 0; j < K; j++) for (let type = 0; type < 3; type++) {
			if (!(mask & (1 << type)) || !s.controls[j * 3 + type].enabled) continue;
			const key = playground1aKeys[type];
			probe.v1.set(build.v1); probe.v2.set(build.v2); probe.s.set(build.s);
			let best = playground1aSim(s, probe, s.N, 0), chosen = build[key][j];
			for (const value of lists[type]) {
				probe.v1.set(build.v1); probe.v2.set(build.v2); probe.s.set(build.s);
				probe[key][j] = value;
				const score = playground1aSim(s, probe, type > 0 ? j + 1 : s.N, mask);
				if (score >= best - 1e-7) continue;
				best = score; chosen = value; improved = true;
			}
			if (chosen !== build[key][j]) {
				build[key][j] = chosen;
				if (type > 0) playground1aSim(s, build, j + 1, mask);
			}
		}
		if (!improved) break;
	}
	for (let k = 0; k < K; k++) for (let type = 0; type < 3; type++) s.controls[k * 3 + type].value = build[playground1aKeys[type]][k];
}

if (typeof module !== 'undefined') module.exports = { playground1a, playground1aEvidence, playground1aChecks };
