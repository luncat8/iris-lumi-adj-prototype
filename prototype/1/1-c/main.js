// owns: shared App state, boot/wiring only. implements no simulation, drawing, or control logic.
const $ = id => document.getElementById(id);

// baseline seeds chosen once so flat/random toggling stays reproducible.
function makeRandomBaseline(n, seed) {
	RNG.seed(seed);
	const a = new Float64Array(n);
	for (let i = 0; i < n; i++) a[i] = RNG.range(-3, 3);
	return a;
}

const App = {
	N: N_POINTS,
	modelKey: 'a',
	model: null,
	baseMode: 'flat',
	baselineFlat: new Float64Array(N_POINTS),
	baselineRandom: makeRandomBaseline(N_POINTS, 0x1f2e3d),
	seed: 1,
	solution: null,
	target: null,
	controls: null,
	current: null,
	err: { maxAbs: 0, rmse: 0, match: false },
	tolerance: 0.05,
	showBase: true, showTarget: true, showCurrent: true, showEffects: true,

	get baseline() { return this.baseMode === 'flat' ? this.baselineFlat : this.baselineRandom; },

	recompute() {
		this.current = this.model.compute(this.controls, this.baseline);
		this.err = this.errorMetrics();
	},
	errorMetrics() {
		const cur = this.current, t = this.target, n = t.length;
		let maxAbs = 0, s = 0;
		for (let i = 0; i < n; i++) {
			const d = Math.abs(cur[i] - t[i]);
			if (d > maxAbs) maxAbs = d;
			s += (cur[i] - t[i]) * (cur[i] - t[i]);
		}
		const rmse = Math.sqrt(s / n);
		return { maxAbs, rmse, match: maxAbs <= this.tolerance };
	},
	nextSeed() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed; },
	newTarget() {
		const res = generateTarget(this.model, this.baseline, this.nextSeed());
		this.solution = res.controls;
		this.target = res.target;
		this.controls = makeControls(this.N);
		this.recompute();
	},
	showSolution() { this.controls = cloneControls(this.solution); this.recompute(); },
	reset() { this.controls = makeControls(this.N); this.recompute(); },
	setBaseline(mode) {
		this.baseMode = mode;
		this.target = this.model.compute(this.solution, this.baseline);
		this.recompute();
	},
	setModel(key) {
		this.modelKey = key;
		this.model = getModel(key);
		this.newTarget();
	}
};

function refresh() { App.recompute(); View.draw(App); UI.update(); window.__refresh = refresh; }

function boot() {
	buildModels();
	App.model = getModel(App.modelKey);

	$('modelSel').innerHTML = MODEL_KEYS
		.map(k => `<option value="${k}">${MODELS[k].label}</option>`).join('');

	UI.build();
	View.setup();
	App.newTarget();
	refresh();
}

if (typeof document !== 'undefined') {
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
	else boot();
}
