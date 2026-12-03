// owns: 1-b adapter — wraps the real model.js (proof oracle) behind the Engine contract
// edit for: 1-b session mapping, K/stage choice
// 1-b model.js is loaded by index.html; this wraps it. K=4 -> N=24, matches 1-e's length.

const e1b = {
	id: '1-b',
	title: '1-b · proof oracle',
	verifiable: true,
	diligence: 'exhaustive DFS proof (only-1 & 1+2 impossible; all-3 solvable)',
	tol: CFG.TOL,
	baseModes: ['curve', 'line'],
	N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,
	K: 4,

	generate(seed, baseMode) {
		const K = this.K;
		const level = makeLevel(seed, K, 3, baseMode === 'line' ? 'line' : 'curve');
		const gridXs = [];
		for (let k = 0; k < K; k++) gridXs.push(k * CFG.S);
		const r = mulberry32((seed ^ 0x9e3779b9) >>> 0);
		const usable = subpointsUsable(r, gridXs);
		const zero = zeroParams(K);
		const controls = {
			a: Float64Array.from(zero.a),
			b: Float64Array.from(zero.b),
			c: Float64Array.from(zero.c),
		};
		this.session = {
			level,
			target: level.target,
			base: level.base,
			controls,
			solution: level.sol,
			usable,
			K,
		};
		this.N = level.N;
		this.C = 1;
		this.gridXs = gridXs;
		this.controls = [
			{ id: 'a', type: 1, label: '1st', min: -CFG.A_MAX, max: CFG.A_MAX, step: 1, def: 0, avail: () => true },
			{ id: 'b', type: 2, label: '2nd', min: -CFG.B_MAX, max: CFG.B_MAX, step: 1, def: 0, avail: () => true },
			{ id: 'c', type: 3, label: '3rd', min: 0, max: CFG.C_MAX, step: 1, def: 0, avail: i => !this.subpointsOn || usable.has(gridXs[i]) },
		];
		return this;
	},

	evaluate() {
		const s = this.session;
		const sim = simulate(s.controls, s.K);
		const result = new Float64Array(s.level.N);
		for (let i = 0; i < s.level.N; i++) result[i] = s.level.base[i] + sim.g[i];
		return { result, infl: { c1: sim.e1, c2: sim.e2, c3: sim.e3 } };
	},

	setValue(id, i, v) {
		this.session.controls[id][i] = Math.round(v);
	},
	getValues() { return this.session.controls; },
	resetControls() {
		this.session.controls.a.fill(0);
		this.session.controls.b.fill(0);
		this.session.controls.c.fill(0);
	},
	showSolution() {
		this.session.controls.a.set(this.session.solution.a);
		this.session.controls.b.set(this.session.solution.b);
		this.session.controls.c.set(this.session.solution.c);
	},

	autoFit(mask) {
		const s = this.session;
		const use = { a: !!(mask & 1), b: !!(mask & 2), c: !!(mask & 4) };
		const fit = bestFit(s.level.gStar, s.K, use, [s.level.sol]);
		s.controls.a.set(fit.params.a);
		s.controls.b.set(fit.params.b);
		s.controls.c.set(fit.params.c);
		return { solved: fit.ok / s.level.N, maxErr: fit.max };
	},
	humanLike() {
		const s = this.session;
		const p = sequentialFit(s.level.gStar, s.K, { a: true, b: true, c: true }, 1);
		const polished = polish(p, s.level.gStar, s.K, { a: true, b: true, c: true });
		s.controls.a.set(polished.a);
		s.controls.b.set(polished.b);
		s.controls.c.set(polished.c);
		const st = errStats(simulate(s.controls, s.K).g, s.level.gStar);
		return { solved: st.ok / s.level.N, maxErr: st.max };
	},
	setSubpoints(on) { this.subpointsOn = on; },
};

if (typeof module !== 'undefined') module.exports = { e1b };
