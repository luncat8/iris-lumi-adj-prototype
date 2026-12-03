// owns: shared model parameters, control config, the A/B/C registry, and seeded target generation.
// Model factory functions (makeModelA/B/C) live in model-a.js / model-b.js / model-c.js and are
// called here at boot; this file holds no simulation math of its own.

const N_POINTS = 16;

// Prototype control parameters shared by all three options (plan: tuning assumptions, not guarantees).
const CONTROL_CONFIG = {
	N: N_POINTS,
	a: { unlockFrom: 0, min: -3, max: 3, step: 1, integer: true },
	b: { unlockFrom: 5, min: -3, max: 3, step: 0.25 },
	c: { unlockFrom: 9, min: -3, max: 3, step: 0.05 }
};

const COL = {
	base: '#9ca3af', target: '#2563eb', current: '#16a34a',
	a: '#f59e0b', b: '#a855f7', c: '#06b6d4', rem: '#ef4444',
	grid: '#e5e7eb', axis: '#374151', text: '#111827'
};

const MODEL_KEYS = ['a', 'b', 'c'];

function makeControls(n) {
	return { a: new Float64Array(n), b: new Float64Array(n), c: new Float64Array(n) };
}

function cloneControls(c) {
	return {
		a: Float64Array.from(c.a),
		b: Float64Array.from(c.b),
		c: Float64Array.from(c.c)
	};
}

function quantize(v, step) {
	return Math.round(v / step) * step;
}

// Apply randomly chosen valid controls to the same model+baseline; retain them as the solution.
function generateTarget(model, base, seed) {
	RNG.seed(seed);
	const cfg = CONTROL_CONFIG;
	const n = base.length;
	const ctl = makeControls(n);
	for (let i = 0; i < n; i++) ctl.a[i] = RNG.intRange(cfg.a.min, cfg.a.max);
	for (let i = cfg.b.unlockFrom; i < n; i++) ctl.b[i] = quantize(RNG.range(cfg.b.min, cfg.b.max), cfg.b.step);
	for (let i = cfg.c.unlockFrom; i < n; i++) ctl.c[i] = quantize(RNG.range(cfg.c.min, cfg.c.max), cfg.c.step);
	// Force at least one nonzero b and one nonzero c so the target needs more than type 1 alone.
	ensureNonzero(ctl.b, cfg.b.unlockFrom, n, cfg.b.step);
	ensureNonzero(ctl.c, cfg.c.unlockFrom, n, cfg.c.step);
	return { controls: ctl, target: model.compute(ctl, base) };
}

function ensureNonzero(arr, from, n, step) {
	let any = false;
	for (let i = from; i < n; i++) if (Math.abs(arr[i]) > 1e-9) { any = true; break; }
	if (any) return;
	const i = from + RNG.intRange(0, n - 1 - from);
	let v = quantize(RNG.range(arr.constructor ? -3 : -3, 3), step);
	if (Math.abs(v) < 1e-9) v = step;
	arr[i] = v;
}

const MODELS = {};
function buildModels() {
	MODELS.a = makeModelA();
	MODELS.b = makeModelB();
	MODELS.c = makeModelC();
}
function getModel(key) { return MODELS[key]; }

if (typeof module !== 'undefined') {
	module.exports = { N_POINTS, CONTROL_CONFIG, COL, MODELS, buildModels, getModel, makeControls, cloneControls, quantize, generateTarget };
}
