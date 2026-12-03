// owns: 2-claude adapter — ports the inline sketch's sim/auto behind the Engine contract
// edit for: 2-claude formulas, seeded generation
// ported from prototype/1/2-claude-opus-5.5-low.html (inline script, not a loadable module).

const CL_N = 16, CL_BF = 4, CL_CF = 8, CL_W = 0.35, CL_G = 0.10;
const clK1 = d => d <= 3 ? Math.pow(10, -d / 3) : 0.1;

// 1st: impulse a*K1(d). 2nd: velocity kick into a slightly self-exciting oscillator.
// 3rd: damping at that step kills the self-excitation. y = c1 + damped; c2 = undamped; c3 = damped - undamped.
function clSim(P) {
	const c1 = new Array(CL_N), damped = new Array(CL_N), raw = new Array(CL_N), y = new Array(CL_N);
	let p = 0, v = 0, p0 = 0, v0 = 0;
	for (let k = 0; k < CL_N; k++) {
		let s = 0;
		for (let i = 0; i <= k; i++) s += P.a[i] * clK1(k - i);
		c1[k] = s;
		const kick = k >= CL_BF ? P.b[k] * 0.5 : 0;
		v += kick; p += v; damped[k] = p;
		v -= CL_W * p; v *= (1 + CL_G - (k >= CL_CF ? P.c[k] : 0));
		v0 += kick; p0 += v0; raw[k] = p0;
		v0 -= CL_W * p0; v0 *= (1 + CL_G);
		y[k] = c1[k] + damped[k];
	}
	const c2 = raw;
	const c3 = damped.map((x, k) => x - raw[k]);
	return { y, c1, c2, c3 };
}

function clMulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const clBetween = (r, lo, hi) => lo + (hi - lo) * r();
const clSnap = (v, step) => { const s = Math.round(v / step) * step; return s === 0 ? 0 : Number(s.toFixed(4)); };

function clRandP(r) {
	const P = { a: new Array(CL_N).fill(0), b: new Array(CL_N).fill(0), c: new Array(CL_N).fill(0) };
	for (let k = 0; k < CL_N; k++) {
		P.a[k] = r() < 0.6 ? Math.round(clBetween(r, -3, 3)) : 0;
		if (k >= CL_BF && r() < 0.5) P.b[k] = clSnap(clBetween(r, -1.5, 1.5), 0.05);
		if (k >= CL_CF && r() < 0.5) P.c[k] = clSnap(clBetween(r, 0, 0.5), 0.02);
	}
	return P;
}

const eclaude = {
	id: '2-claude',
	title: '2-claude · compact sketch',
	verifiable: false,
	diligence: 'best-effort auto-fit, not certified',
	tol: 0.1,
	baseModes: [],
	N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,

	generate(seed) {
		const r = clMulberry32(seed);
		const solution = clRandP(r);
		const target = clSim(solution).y;
		const controls = { a: new Array(CL_N).fill(0), b: new Array(CL_N).fill(0), c: new Array(CL_N).fill(0) };
		const r2 = clMulberry32((seed ^ 0x9e3779b9) >>> 0);
		const usable = subpointsUsable(r2, Array.from({length:CL_N},(_,i)=>i));
		this.session = { target, solution, controls };
		this.N = CL_N;
		this.C = 1;
		this.gridXs = Array.from({length:CL_N},(_,i)=>i);
		this.controls = [
			{ id: 'a', type: 1, label: '1st', min: -3, max: 3, step: 1, def: 0, avail: () => true },
			{ id: 'b', type: 2, label: '2nd', min: -2, max: 2, step: 0.05, def: 0, avail: i => i >= CL_BF },
			{ id: 'c', type: 3, label: '3rd', min: 0, max: 0.6, step: 0.02, def: 0, avail: i => i >= CL_CF && (!this.subpointsOn || usable.has(i)) },
		];
		return this;
	},

	evaluate() {
		const r = clSim(this.session.controls);
		return { result: r.y, infl: { c1: r.c1, c2: r.c2, c3: r.c3 } };
	},

	setValue(id, i, v) {
		this.session.controls[id][i] = clSnap(v, this.ctrlOf(id).step);
	},
	getValues() { return this.session.controls; },
	resetControls() {
		this.session.controls.a.fill(0);
		this.session.controls.b.fill(0);
		this.session.controls.c.fill(0);
	},
	showSolution() {
		this.session.controls.a = this.session.solution.a.slice();
		this.session.controls.b = this.session.solution.b.slice();
		this.session.controls.c = this.session.solution.c.slice();
	},

	autoFit(mask) {
		const s = this.session;
		const groups = [];
		if (mask & 1) groups.push(1);
		if (mask & 2) groups.push(2);
		if (mask & 4) groups.push(3);
		const ty = clSim(s.solution).y;
		const P = { a: new Array(CL_N).fill(0), b: new Array(CL_N).fill(0), c: new Array(CL_N).fill(0) };
		const opts = { 1: [-3, -2, -1, 0, 1, 2, 3], 2: [], 3: [] };
		for (let v = -2; v <= 2.001; v += 0.05) opts[2].push(clSnap(v, 0.05));
		for (let v = 0; v <= 0.601; v += 0.02) opts[3].push(clSnap(v, 0.02));
		const key = { 1: 'a', 2: 'b', 3: 'c' }, from = { 1: 0, 2: CL_BF, 3: CL_CF };
		for (let pass = 0; pass < 6; pass++) {
			for (let k = 0; k < CL_N; k++) {
				for (const g of groups) {
					if (k < from[g]) continue;
					let best = P[key[g]][k], bc = Infinity;
					for (const v of opts[g]) {
						P[key[g]][k] = v;
						const c = clCost(P, ty);
						if (c < bc) { bc = c; best = v; }
					}
					P[key[g]][k] = best;
				}
			}
		}
		s.controls = P;
		const y = clSim(P).y;
		let max = 0, solved = 0;
		for (let k = 0; k < CL_N; k++) {
			const e = Math.abs(y[k] - ty[k]);
			if (e > max) max = e;
			if (e < 0.1) solved++;
		}
		return { solved: solved / CL_N, maxErr: max };
	},
	humanLike() { return this.autoFit(7); },
	setSubpoints(on) { this.subpointsOn = on; },

	ctrlOf(id) {
		for (const ct of this.controls) if (ct.id === id) return ct;
		return this.controls[0];
	},
};

function clCost(P, ty) {
	const y = clSim(P).y;
	let s = 0;
	for (let k = 0; k < CL_N; k++) s += (y[k] - ty[k]) * (y[k] - ty[k]);
	return s;
}


if (typeof module !== 'undefined') module.exports = { eclaude };
