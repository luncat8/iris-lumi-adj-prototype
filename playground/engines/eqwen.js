// owns: 2-qwen adapter — wraps the real game.js (long N=40 engine) behind the Engine contract
// edit for: 2-qwen session mapping, seeded generation
// 2-qwen game.js is loaded by index.html; this wraps it. Its generatePuzzle uses Math.random,
// so the adapter regenerates with a seeded rng (target reachable by construction; not certified).

const eqwen = {
	id: '2-qwen',
	title: '2-qwen · long N=40',
	verifiable: false,
	diligence: 'best-effort auto-fit filter; not certified',
	tol: TOL,
	baseModes: [],
	N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,

	generate(seed) {
		const a1 = zero(), a2 = zero(), a3 = zero();
		const r = qMulberry32(seed);
		const base = Math.round((r() * 4 - 2) * 2) / 2;
		for (let x = 0; x < N; x++) {
			a1[x] = x < 5 ? (x % 2 === 0 ? qRint(r, 2, 3) * (r() < 0.5 ? -1 : 1) : qRint(r, 0, 2) - 1) : (r() < 0.45 ? qRint(r, -3, 3) : 0);
		}
		let slope = 0, lastP = UNLOCK2 - 4;
		const crisisAt = qRint(r, 7, 15);
		for (let x = UNLOCK2; x < N; x++) {
			const want = x === crisisAt || (r() < 0.26 && x - lastP >= 3);
			if (!want) continue;
			const kick = x === crisisAt ? (r() < 0.5 ? -1 : 1) * (1.6 + r() * 1.2) : (r() * 2.4 - 1.2) - slope;
			a2[x] = qClamp(Math.round((kick / SLOPE) * 10) / 10, -3, 3);
			if (a2[x] !== 0) { slope += a2[x] * SLOPE; lastP = x; }
		}
		a3[qClamp(crisisAt + qRint(r, 3, 6), UNLOCK3, N - 2)] = Math.round((0.45 + r() * 0.25) * 20) / 20;
		let last3 = -9;
		for (let x = UNLOCK3; x < N; x++) {
			if (a3[x] === 0 && r() < 0.22 && x - last3 >= 4) a3[x] = Math.round((0.15 + r() * 0.4) * 20) / 20;
			if (a3[x] !== 0) last3 = x;
		}
		const target = computeCurves(a1, a2, a3, base).result;
		const controls = { a1: zero(), a2: zero(), a3: zero() };
		const r2 = qMulberry32((seed ^ 0x9e3779b9) >>> 0);
		const usable = subpointsUsable(r2, Array.from({length:N},(_,i)=>i));
		this.session = { base, target, solution: { a1, a2, a3 }, controls };
		this.N = N;
		this.C = 1;
		this.gridXs = Array.from({length:N},(_,i)=>i);
		this.controls = [
			{ id: 'a1', type: 1, label: '1st', min: -3, max: 3, step: 1, def: 0, avail: () => true },
			{ id: 'a2', type: 2, label: '2nd', min: -3, max: 3, step: 0.1, def: 0, avail: i => i >= UNLOCK2 },
			{ id: 'a3', type: 3, label: '3rd', min: 0, max: 0.8, step: 0.05, def: 0, avail: i => i >= UNLOCK3 && (!this.subpointsOn || usable.has(i)) },
		];
		return this;
	},

	evaluate() {
		const s = this.session;
		const c = computeCurves(s.controls.a1, s.controls.a2, s.controls.a3, s.base);
		return { result: c.result, infl: { c1: c.inf1, c2: c.inf2, c3: c.inf3 } };
	},

	setValue(id, i, v) {
		this.session.controls[id][i] = qSnap(v, this.ctrlOf(id).step);
	},
	getValues() { return this.session.controls; },
	resetControls() {
		this.session.controls.a1.fill(0);
		this.session.controls.a2.fill(0);
		this.session.controls.a3.fill(0);
	},
	showSolution() {
		this.session.controls.a1 = this.session.solution.a1.slice();
		this.session.controls.a2 = this.session.solution.a2.slice();
		this.session.controls.a3 = this.session.solution.a3.slice();
	},

	autoFit(mask) {
		const s = this.session;
		const types = [];
		if (mask & 1) types.push(1);
		if (mask & 2) types.push(2);
		if (mask & 4) types.push(3);
		const f = autoFit(types, s.target, s.base);
		s.controls.a1 = f.a1;
		s.controls.a2 = f.a2;
		s.controls.a3 = f.a3;
		const m = metrics(f.comp.result, s.target);
		return { solved: m.inTol / N, maxErr: m.maxErr };
	},
	humanLike() { return this.autoFit(7); },
	setSubpoints(on) { this.subpointsOn = on; },

	ctrlOf(id) {
		for (const ct of this.controls) if (ct.id === id) return ct;
		return this.controls[0];
	},
};

function qMulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const qRint = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const qClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const qSnap = (v, step) => { const s = Math.round(v / step) * step; return s === 0 ? 0 : Number(s.toFixed(4)); };


if (typeof module !== 'undefined') module.exports = { eqwen };
