// owns: 1-c adapter — wraps models.js (A/B/C) behind the Engine contract; three registry entries
// edit for: 1-c session mapping, model selection
// 1-c rng/model-a/model-b/model-c/models are loaded by index.html; this wraps them.

buildModels();

function makeE1c(key) {
	const model = getModel(key);
	const cfg = CONTROL_CONFIG;
	return {
		id: '1-c·' + key,
		title: MODELS[key].label,
		verifiable: false,
		diligence: 'design harness; no certification',
		tol: 0.05,
		baseModes: ['flat', 'random'],
		N: 0, C: 1, gridXs: [], controls: [], session: null, subpointsOn: false,

		generate(seed, baseMode) {
			const n = N_POINTS;
			const base = baseMode === 'random' ? cRandomBase(n, seed) : new Float64Array(n);
			const res = generateTarget(model, base, seed);
			const controls = makeControls(n);
			RNG.seed((seed ^ 0x9e3779b9) >>> 0);
			const usable = subpointsUsable(() => RNG.next(), Array.from({length:n},(_,i)=>i));
			this.session = { model, base, target: res.target, solution: res.controls, controls };
			this.N = n;
			this.C = 1;
			this.gridXs = Array.from({length:n},(_,i)=>i);
			this.controls = [
				{ id: 'a', type: 1, label: '1st', min: cfg.a.min, max: cfg.a.max, step: cfg.a.step, def: 0, avail: i => i >= cfg.a.unlockFrom },
				{ id: 'b', type: 2, label: '2nd', min: cfg.b.min, max: cfg.b.max, step: cfg.b.step, def: 0, avail: i => i >= cfg.b.unlockFrom },
				{ id: 'c', type: 3, label: '3rd', min: cfg.c.min, max: cfg.c.max, step: cfg.c.step, def: 0, avail: i => i >= cfg.c.unlockFrom && (!this.subpointsOn || usable.has(i)) },
			];
			return this;
		},

		evaluate() {
			const s = this.session;
			const cur = s.model.compute(s.controls, s.base);
			const eff = s.model.decompose(s.controls, s.base).effects;
			return { result: cur, infl: { c1: eff[0].values, c2: eff[1].values, c3: eff[2].values } };
		},

		setValue(id, i, v) {
			this.session.controls[id][i] = quantize(v, this.ctrlOf(id).step);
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
			cGreedyFit(this.session, mask);
			return cSummary(this.session);
		},
		humanLike() { return this.autoFit(7); },
		setSubpoints(on) { this.subpointsOn = on; },

		ctrlOf(id) {
			for (const ct of this.controls) if (ct.id === id) return ct;
			return this.controls[0];
		},
	};
}

const e1cA = makeE1c('a');
const e1cB = makeE1c('b');
const e1cC = makeE1c('c');

function cRandomBase(n, seed) {
	RNG.seed(seed);
	const a = new Float64Array(n);
	for (let i = 0; i < n; i++) a[i] = RNG.range(-3, 3);
	return a;
}

// coordinate descent over the allowed control families; each sweep moves one control
// at a time to the value that lowers RMSE, stopping when a sweep no longer improves.
function cGreedyFit(session, mask) {
	const cfg = CONTROL_CONFIG;
	const keys = [];
	if (mask & 1) keys.push('a');
	if (mask & 2) keys.push('b');
	if (mask & 4) keys.push('c');
	for (let pass = 0; pass < 8; pass++) {
		let improved = false;
		for (const key of keys) {
			const c = cfg[key];
			const arr = session.controls[key];
			for (let i = c.unlockFrom; i < arr.length; i++) {
				let best = arr[i], bestE = cRmse(session);
				for (let v = c.min; v <= c.max + 1e-9; v += c.step) {
					arr[i] = quantize(v, c.step);
					const e = cRmse(session);
					if (e < bestE - 1e-9) { bestE = e; best = quantize(v, c.step); improved = true; }
				}
				arr[i] = best;
			}
		}
		if (!improved) break;
	}
}

function cRmse(session) {
	const cur = session.model.compute(session.controls, session.base);
	let ss = 0;
	for (let i = 0; i < session.target.length; i++) {
		const d = cur[i] - session.target[i];
		ss += d * d;
	}
	return Math.sqrt(ss / session.target.length);
}

function cSummary(session) {
	const cur = session.model.compute(session.controls, session.base);
	let max = 0, solved = 0;
	for (let i = 0; i < session.target.length; i++) {
		const e = Math.abs(cur[i] - session.target[i]);
		if (e > max) max = e;
		if (e <= 0.05) solved++;
	}
	return { solved: solved / session.target.length, maxErr: max };
}


if (typeof module !== 'undefined') module.exports = { e1cA, e1cB, e1cC };
