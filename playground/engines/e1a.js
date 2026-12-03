// owns: 1-a adapter — ports 1-a's curve math (impulse / wave / stabilizer) behind the Engine contract
// edit for: 1-a formulas, seeded generation, greedy autoFit
// ported from prototype/1/1-a/src/game/{model,generator,rng}.js; loaded directly would collide
// with 2-qwen on the globals N, TOL, generatePuzzle.

const A_N = 12;
const A_TOL = 0.15;
const A_R1 = { min: -9, max: 9, step: 0.1 };
const A_R2 = { min: -3, max: 3, step: 0.1 };
const A_R3 = { min: 0, max: 1, step: 0.1 };

// 1st: full effect at its point, ~10x fall in 3 steps, 0.1 tail forever.
const aW1 = d => 0.1 + 0.9 * Math.exp(-(d * d) / 1.96);
// 2nd: starts one point later; trend + growing sinusoid.
const aW2 = d => d <= 0 ? 0 : 0.05 * d + 0.3 * Math.sin(1.1 * d) * Math.sqrt(d);

function aEvaluate(p, initial) {
	const c1 = new Array(A_N).fill(0), c2 = new Array(A_N).fill(0), shift = new Array(A_N).fill(0);
	for (let j = 0; j < A_N; j++) {
		const a1 = p.v1[j], a2 = p.v2[j];
		for (let x = j; x < A_N; x++) {
			const d = x - j;
			if (a1 !== 0) { const v = a1 * aW1(d); c1[x] += v; shift[x] += v; }
			if (a2 !== 0) { const v = a2 * aW2(d); c2[x] += v; shift[x] += v; }
		}
		const s = p.s[j];
		if (s > 0) {
			const hold = shift[j];
			for (let x = j + 1; x < A_N; x++) shift[x] = (1 - s) * shift[x] + s * hold;
		}
	}
	const c3 = shift.map((v, x) => v - c1[x] - c2[x]);
	const result = shift.map((v, x) => initial[x] + v);
	return { c1, c2, c3, result };
}

function aMulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const aBetween = (r, lo, hi) => lo + (hi - lo) * r();
const aSnap = (v, step) => { const s = Math.round(v / step) * step; return s === 0 ? 0 : Number(s.toFixed(2)); };
const aClean = v => Math.round(v * 1000) / 1000;

function aRandomInitial(r) {
	const a1 = aBetween(r, 1.6, 3), f1 = aBetween(r, 0.3, 0.6), p1 = aBetween(r, 0, Math.PI * 2);
	const a2 = aBetween(r, 0.8, 1.6), f2 = aBetween(r, 0.8, 1.3), p2 = aBetween(r, 0, Math.PI * 2);
	const a3 = aBetween(r, 0.3, 0.7), f3 = aBetween(r, 1.5, 2.2), p3 = aBetween(r, 0, Math.PI * 2);
	const trend = aBetween(r, -0.3, 0.3);
	const out = new Array(A_N);
	for (let x = 0; x < A_N; x++) {
		out[x] = aClean(a1 * Math.sin(f1 * x + p1) + a2 * Math.cos(f2 * x + p2) + a3 * Math.sin(f3 * x + p3) + trend * x);
	}
	return out;
}

// "escaping" solution: the target runs away faster than 1st (or 1st+2nd) can follow,
// so the 3rd stabilizer is structurally required — the same idea as 1-a's generator.
function aRandomSolution(r) {
	const p = { v1: new Array(A_N).fill(0), v2: new Array(A_N).fill(0), s: new Array(A_N).fill(0) };
	const dir = r() < 0.5 ? -1 : 1;
	const L = 3 + Math.floor(r() * 3);
	const aMax = L === 3 ? 9 : L === 4 ? 8 : 7.5;
	const a = aBetween(r, 7, aMax);
	let sign = dir;
	for (let j = 0; j < A_N; j++) {
		if (j < L) {
			p.v1[j] = aSnap(dir * a, A_R1.step);
			p.s[j] = 1;
			p.v2[j] = r() < 0.5 ? 0 : aSnap(aBetween(r, -2, 2), A_R2.step);
			continue;
		}
		if (r() > 0.4) sign = -sign;
		p.v1[j] = r() < 0.25 ? 0 : aSnap(sign * aBetween(r, 1, 6), A_R1.step);
		p.v2[j] = r() < 0.45 ? 0 : aSnap(aBetween(r, -2.5, 2.5), A_R2.step);
		p.s[j] = r() < 0.35 ? 0 : aSnap(aBetween(r, 0.4, 1), A_R3.step);
	}
	return p;
}

const e1a = {
	id: '1-a',
	title: '1-a · impulse / wave / stabilizer',
	verifiable: false,
	diligence: 'heuristic checks (only-1 / 1+2 / 1+3), not a formal proof',
	tol: A_TOL,
	baseModes: ['random'],
	N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,

	generate(seed) {
		const r = aMulberry32(seed);
		const initial = aRandomInitial(r);
		const solution = aRandomSolution(r);
		const target = aEvaluate(solution, initial).result;
		const controls = { v1: new Float64Array(A_N), v2: new Float64Array(A_N), s: new Float64Array(A_N) };
		const r2 = aMulberry32((seed ^ 0x9e3779b9) >>> 0);
		const usable = subpointsUsable(r2, Array.from({length:A_N},(_,i)=>i));
		this.session = { initial, target, solution, controls };
		this.N = A_N;
		this.C = 1;
		this.gridXs = Array.from({length:A_N},(_,i)=>i);
		this.controls = [
			{ id: 'v1', type: 1, label: '1st', min: A_R1.min, max: A_R1.max, step: A_R1.step, def: 0, avail: () => true },
			{ id: 'v2', type: 2, label: '2nd', min: A_R2.min, max: A_R2.max, step: A_R2.step, def: 0, avail: () => true },
			{ id: 's', type: 3, label: '3rd', min: A_R3.min, max: A_R3.max, step: A_R3.step, def: 0, avail: i => !this.subpointsOn || usable.has(i) },
		];
		return this;
	},

	evaluate() {
		const r = aEvaluate(this.session.controls, this.session.initial);
		return { result: r.result, infl: { c1: r.c1, c2: r.c2, c3: r.c3 } };
	},

	setValue(id, i, v) {
		this.session.controls[id][i] = aSnap(v, this.ctrlOf(id).step);
	},
	getValues() { return this.session.controls; },
	resetControls() {
		this.session.controls.v1.fill(0);
		this.session.controls.v2.fill(0);
		this.session.controls.s.fill(0);
	},
	showSolution() {
		this.session.controls.v1.set(this.session.solution.v1);
		this.session.controls.v2.set(this.session.solution.v2);
		this.session.controls.s.set(this.session.solution.s);
	},

	autoFit(mask) {
		aGreedyFit(this.session, mask);
		return aSummary(this.session);
	},
	humanLike() {
		return this.autoFit(7);
	},
	setSubpoints(on) { this.subpointsOn = on; },

	ctrlOf(id) {
		for (const ct of this.controls) if (ct.id === id) return ct;
		return this.controls[0];
	},
};

// left-to-right greedy: at each point, set each allowed control to the value that
// minimizes |err| over the point and the next one. Two passes refine.
function aGreedyFit(session, mask) {
	const ctl = session.controls;
	const defs = [['v1', 1, A_R1], ['v2', 2, A_R2], ['s', 3, A_R3]];
	for (let pass = 0; pass < 2; pass++) {
		for (let x = 0; x < A_N; x++) {
			for (const [id, type, R] of defs) {
				if (!(mask & (1 << (type - 1)))) continue;
				let best = ctl[id][x], bestScore = Infinity;
				for (let v = R.min; v <= R.max + 1e-9; v += R.step) {
					ctl[id][x] = aSnap(v, R.step);
					const r = aEvaluate(ctl, session.initial);
					let sc = 0;
					for (let k = x; k < Math.min(A_N, x + 2); k++) sc += Math.abs(r.result[k] - session.target[k]);
					if (sc < bestScore) { bestScore = sc; best = ctl[id][x]; }
				}
				ctl[id][x] = best;
			}
		}
	}
}

function aSummary(session) {
	const r = aEvaluate(session.controls, session.initial);
	let max = 0, solved = 0;
	for (let i = 0; i < A_N; i++) {
		const e = Math.abs(r.result[i] - session.target[i]);
		if (e > max) max = e;
		if (e <= A_TOL) solved++;
	}
	return { solved: solved / A_N, maxErr: max };
}


if (typeof module !== 'undefined') module.exports = { e1a };
