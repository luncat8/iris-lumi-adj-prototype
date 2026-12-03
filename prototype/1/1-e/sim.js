// owns: curve engine state machine, adj buffers, run buffers
// edit for: engine formulas, default engine constants

const SIM_P = 0, SIM_T = 1, SIM_V = 2, SIM_L = 3, SIM_ZR = 4, SIM_ZI = 5, SIM_T3 = 6, SIM_PS = 7, SIM_ZRS = 8, SIM_ZIS = 9, SIM_A = 10;
const SIM_STATE = 11;

function simParams() {
	const p = {
		R1: Math.pow(10, -1 / 3),
		TAIL: 0.1,
		ONSET: 0.3,
		G2: 0.5,
		W: 2 * Math.PI / 6,
		RHO: 1.2,
		KICK: 1.2,
		cosW: 0,
		sinW: 0,
	};
	simParamsUpdate(p);
	return p;
}

function simParamsUpdate(p) {
	p.cosW = Math.cos(p.W);
	p.sinW = Math.sin(p.W);
}

function adjCreate(N, C) {
	const n = N * C;
	const adj = { N, C, a1: new Int8Array(n), a2: new Float32Array(n), a2r: new Float32Array(n), a3f: new Float32Array(n), a3t: new Float32Array(n) };
	adj.a2r.fill(1);
	return adj;
}

// y/c/err in float64: the shadow beat grows to ~1e2, float32 would break the exact decomposition check
function simCreate(N, C) {
	const n = N * C;
	return {
		N, C,
		y: new Float64Array(n), c1: new Float64Array(n), c2: new Float64Array(n), c3: new Float64Array(n),
		err: new Float64Array(n), beat: new Float64Array(n), beatShadow: new Float64Array(n),
		snap: new Float64Array(C * (N + 1) * SIM_STATE),
	};
}

// snapshot k holds the state before point k, so a run can restart at any point
function simRun(run, level, adj, from, to) {
	for (let c = 0; c < run.C; c++) simRunChannel(run, level, adj, c, from, to);
}

function simRunChannel(run, level, adj, c, from, to) {
	const p = level.params, N = run.N, snap = run.snap;
	const R1 = p.R1, TAIL = p.TAIL, ONSET = p.ONSET, G2 = p.G2, RHO = p.RHO, KICK = p.KICK, cw = p.cosW, sw = p.sinW;
	let k = (c * (N + 1) + from) * SIM_STATE;
	let P = snap[k + SIM_P], T = snap[k + SIM_T], V = snap[k + SIM_V], L = snap[k + SIM_L];
	let zr = snap[k + SIM_ZR], zi = snap[k + SIM_ZI], T3 = snap[k + SIM_T3];
	let Ps = snap[k + SIM_PS], zrs = snap[k + SIM_ZRS], zis = snap[k + SIM_ZIS], A = snap[k + SIM_A];
	for (let x = from; x < to; x++) {
		const i = c * N + x;
		const a1 = adj.a1[i], a2 = adj.a2[i], keep = 1 - adj.a3f[i];
		// 1st kernel: ONSET at its own point, full one point later, then x10 smaller in 3 points, TAIL forever.
		// a partial onset means a mistake cannot be cancelled by one opposite impulse (recovery takes 2+ points)
		P = P * R1 + A * (1 - TAIL);
		Ps = Ps * R1 + A * (1 - TAIL);
		T += A * TAIL;
		A = a1;
		// 3rd absorbs past transients; this point's fresh 1st onset is not past yet
		P *= keep; zr *= keep; zi *= keep;
		T3 += adj.a3t[i];
		const y = level.base[i] + P + T + ONSET * a1 + L + zr + T3;
		run.y[i] = y;
		run.c1[i] = Ps + T + ONSET * a1;
		run.c2[i] = L + zrs;
		run.c3[i] = P + zr - Ps - zrs + T3;
		run.err[i] = y - level.target[i];
		run.beat[i] = Math.hypot(zr, zi);
		run.beatShadow[i] = Math.hypot(zrs, zis);
		V += G2 * a2;
		L += V;
		const nr = RHO * (zr * cw - zi * sw), ni = RHO * (zr * sw + zi * cw);
		const nrs = RHO * (zrs * cw - zis * sw), nis = RHO * (zrs * sw + zis * cw);
		const kick = KICK * adj.a2r[i] * a2 * Math.abs(a2);
		zr = nr + kick; zi = ni;
		zrs = nrs + kick; zis = nis;
		k += SIM_STATE;
		snap[k + SIM_P] = P; snap[k + SIM_T] = T; snap[k + SIM_V] = V; snap[k + SIM_L] = L;
		snap[k + SIM_ZR] = zr; snap[k + SIM_ZI] = zi; snap[k + SIM_T3] = T3;
		snap[k + SIM_PS] = Ps; snap[k + SIM_ZRS] = zrs; snap[k + SIM_ZIS] = zis; snap[k + SIM_A] = A;
	}
}

if (typeof module !== 'undefined') module.exports = { simParams, simParamsUpdate, adjCreate, simCreate, simRun };
