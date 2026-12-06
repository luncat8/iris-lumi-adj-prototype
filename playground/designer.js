// owns: preset-driven 1-b curve generation and designer analysis
// edit for: input validation, solver evidence and recommendations

function playgroundDesigner() {
	const native = typeof module !== 'undefined' && module.exports
		? require('../prototype/1/1-b/src/game/model.js')
		: { CFG, zeroParams, cloneParams, mulberry32, simulate, errStats };
	const { CFG: config, zeroParams: empty, cloneParams: copy, mulberry32: random, simulate: run, errStats: errors } = native;
	const S = config.S;
	const HUMAN_SCALE = 1.5; // humanmax that maps to difficulty 1.0; 0.05 tol is "solved"
	const A_RANGE = range(-config.A_MAX, config.A_MAX);
	const B_RANGE = range(-config.B_MAX, config.B_MAX);

	function range(lo, hi) { const a = []; for (let i = lo; i <= hi; i++) a.push(i); return a; }
	function cRange(cap) { return range(0, Math.max(0, Math.min(config.C_MAX, cap | 0))); }
	function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
	function cloneDesign(d) { return JSON.parse(JSON.stringify(d)); }


	function defaultDesign() {
		// Matches the draft example: a = 0,1,1,2,... and minigames at fixed places (0,0,1,...).
		// Availability conflicts in authored content are reported, not silently masked.
		return {
			engine: '1-b',
			points: 12,
			task: 'curve',
			seed: 20261206,
			preset: {
				a: [0, 1, 1, 2, -1, 0, 1, 2, -2, 1, 0, 1],
				b: [0, 0, 2, 2, 0, -2, 2, 2, 0, -1, 2, -1],
				mg: [
					{ open: false }, { open: false }, { open: false }, { open: true, strength: 7, solve: 0.5 },
					{ open: false }, { open: true, strength: 7, solve: 0.5 }, { open: false },
					{ open: true, strength: 7, solve: 0.5 }, { open: false },
					{ open: true, strength: 7, solve: 0.5 }, { open: false }, { open: false },
				],
			},
			unlock: { bFrom: 2, cFrom: 3 },
			target: { difficulty: 0.55, band: 0.18, mgEssentialMin: 0.4 },
		};
	}


	function effectiveParams(preset) {
		const K = preset.a.length;
		const a = preset.a.slice();
		const b = (preset.b && preset.b.length === K) ? preset.b.slice() : new Array(K).fill(0);
		const c = [];
		const mg = preset.mg || [];
		for (let k = 0; k < K; k++) {
			const m = mg[k];
			if (m && m.open) {
				const strength = m.strength || 0;
				c.push(strength);
			} else c.push(0);
		}
		return { a, b, c, K };
	}

	function validateDesign(design) {
		const K = design.points, p = design.preset;
		if (!p) throw new Error('preset is required');
		if (design.task && !['curve', 'line'].includes(design.task)) throw new Error('task must be curve or line');
		if (!Number.isInteger(K) || K < 1) throw new Error('points must be a positive integer');
		for (const [key, max] of [['a', config.A_MAX], ['b', config.B_MAX]]) {
			if (key === 'b' && p[key] === undefined) continue;
			if (!Array.isArray(p[key]) || p[key].length !== K) throw new Error(`${key} must have points entries`);
			if (!p[key].every(v => Number.isInteger(v) && Math.abs(v) <= max)) throw new Error(`${key} values must be integers within native limits`);
		}
		if (p.mg !== undefined && (!Array.isArray(p.mg) || p.mg.length !== K)) throw new Error('mg must have points entries');
		for (const m of p.mg || []) {
			if (!m || typeof m.open !== 'boolean') throw new Error('mg entries require open boolean');
			if (m.solve !== undefined && (!Number.isFinite(m.solve) || m.solve < 0 || m.solve > 1)) throw new Error('minigame solve must be within 0..1');
			if (!m.open) continue;
			if (!Number.isInteger(m.strength) || m.strength < 0 || m.strength > config.C_MAX) throw new Error('minigame strength outside native limits');
		}
		if (design.second && (design.second.length !== K || !design.second.every(v => typeof v === 'boolean'))) throw new Error('second availability must have points booleans');
		for (const v of Object.values(design.unlock || {})) {
			if (!Number.isInteger(v) || v < 0 || v > K) throw new Error('unlock points must be within 0..points');
		}
	}

	function makeLevelFromPreset(design) {
		validateDesign(design);
		const K = design.points;
		const seed = design.seed ?? 1;
		const task = design.task || 'curve';
		const sol = effectiveParams(design.preset);
		const gStar = run(sol, K).g;
		// Background base, generated from the seed only (independent of the solution), mirrors
		// the native generator so curve/line modes share one base and one solution.
		const rng2 = random(seed * 104729 + 17);
		const gauss = () => rng2() + rng2() + rng2() + rng2() - 2;
		const N = K * S;
		let base;
		if (task === 'line') {
			const y0 = (rng2() - 0.5) * 6;
			const kk = (rng2() - 0.5) * 0.12;
			base = Array.from({ length: N }, (_, n) => y0 + kk * n);
		} else {
			base = [];
			let y = (rng2() - 0.5) * 6, v = 0;
			for (let n = 0; n < N; n++) { base.push(y); v = 0.8 * v + 0.45 * gauss(); y += v - 0.03 * y; }
		}
		const target = base.map((bb, n) => bb + gStar[n]);
		if (task === 'line') {
			for (let n = 0; n < N; n++) { target[n] = base[n]; base[n] = target[n] - gStar[n]; }
		}
		return { K, N, base, target, gStar, sol, preset: design.preset, design, seed, task };
	}


	function availability(design) {
		const K = design.points;
		const mg = design.preset.mg || [];
		const bFrom = (design.unlock && design.unlock.bFrom != null) ? design.unlock.bFrom : 2;
		const cFrom = (design.unlock && design.unlock.cFrom != null) ? design.unlock.cFrom : 4;
		return {
			open(k, type) {
				if (type === 0) return true;                 // 1st always
				if (type === 1) return design.second ? design.second[k] : k >= bFrom;            // 2nd from bFrom
				if (type === 2) return k >= cFrom && !!(mg[k] && mg[k].open); // minigame
				return false;
			},
			cCap(k) {
				const m = mg[k];
				return (m && m.open) ? config.C_MAX : 0;
			},
		};
	}

	const NO_AVAIL = { open: (k, t) => t === 0, cCap: () => 0 };


	function sseWindow(p, K, gStar, n0, n1) {
		const g = run(p, K).g;
		let s = 0;
		for (let n = n0; n < n1; n++) { const d = g[n] - gStar[n]; s += d * d; }
		return s;
	}

	function fitAll(gStar, K, use, avail, look) {
		const N = K * S;
		const p = empty(K);
		look = look || 1;
		for (let k = 0; k < K; k++) {
			const n0 = k * S, n1 = Math.min(N, n0 + look * S);
			let best = Infinity, ba = 0, bb = 0, bc = 0;
			const aR = use.a ? A_RANGE : [0];
			const bR = (use.b && avail.open(k, 1)) ? B_RANGE : [0];
			const cR = (use.c && avail.open(k, 2)) ? cRange(avail.cCap(k)) : [0];
			for (const a of aR) for (const b of bR) for (const c of cR) {
				p.a[k] = a; p.b[k] = b; p.c[k] = c;
				const e = sseWindow(p, K, gStar, n0, n1);
				if (e < best - 1e-12) { best = e; ba = a; bb = b; bc = c; }
			}
			p.a[k] = ba; p.b[k] = bb; p.c[k] = bc;
		}
		return polishAvail(p, gStar, K, use, avail);
	}

	function tryControl(p, key, k, values, gStar, K) {
		const N = K * S;
		const cur0 = sseWindow(p, K, gStar, 0, N);
		const keep = p[key][k];
		let bestV = keep, bestE = cur0;
		for (const v of values) {
			if (v === keep) continue;
			p[key][k] = v;
			const e = sseWindow(p, K, gStar, 0, N);
			if (e < bestE - 1e-12) { bestE = e; bestV = v; }
		}
		p[key][k] = bestV;
		return cur0 - bestE;
	}

	function polishAvail(p, gStar, K, use, avail) {
		const N = K * S;
		for (let sweep = 0; sweep < 40; sweep++) {
			let improved = false;
			for (let k = 0; k < K; k++) {
				if (use.a) { if (tryControl(p, 'a', k, A_RANGE, gStar, K) > 0) improved = true; }
				if (use.b) { const bR = avail.open(k, 1) ? B_RANGE : [0]; if (tryControl(p, 'b', k, bR, gStar, K) > 0) improved = true; }
				if (use.c) { const cR = avail.open(k, 2) ? cRange(avail.cCap(k)) : [0]; if (tryControl(p, 'c', k, cR, gStar, K) > 0) improved = true; }
			}
			if (!improved) break;
		}
		return p;
	}

	function segMax(p, K, gStar, n0, n1) {
		const g = run(p, K).g;
		let mx = 0;
		for (let n = n0; n < n1; n++) mx = Math.max(mx, Math.abs(g[n] - gStar[n]));
		return mx;
	}

	function pickGreedy(p, key, k, values, gStar, K, n0, n1) {
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		let cur = sseWindow(p, K, gStar, n0, n1);
		const keep = p[key][k];
		let bestV = keep, bestE = cur;
		for (const v of values) {
			if (v === keep) continue;
			p[key][k] = v;
			const e = sseWindow(p, K, gStar, n0, n1);
			if (e < bestE - 1e-12) { bestE = e; bestV = v; }
		}
		p[key][k] = bestV;
	}

	// Typical-player pass for one segment: 1st -> 2nd -> 3rd, retry once, step back at most 1.
	function humanStepAvail(p, k, K, gStar, avail) {
		const n0 = k * S, n1 = n0 + S;
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 0)) pickGreedy(p, 'a', k, A_RANGE, gStar, K, n0, n0 + 1);
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 1)) pickGreedy(p, 'b', k, B_RANGE, gStar, K, n0 + 1, n1);
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 2)) {
			const prevC = p.c[k];
			pickGreedy(p, 'c', k, cRange(avail.cCap(k)), gStar, K, n0 + 1, n1);
			if (p.c[k] !== prevC && avail.open(k, 0)) pickGreedy(p, 'a', k, A_RANGE, gStar, K, n0, n0 + 1);
		}
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 0)) pickGreedy(p, 'a', k, A_RANGE, gStar, K, n0, n0 + 1);
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 1)) pickGreedy(p, 'b', k, B_RANGE, gStar, K, n0 + 1, n1);
		if (segMax(p, K, gStar, n0, n1) < config.TOL) return;
		if (avail.open(k, 2)) pickGreedy(p, 'c', k, cRange(avail.cCap(k)), gStar, K, n0 + 1, n1);
		if (segMax(p, K, gStar, n0, n1) >= 3 * config.TOL && k > 0) {
			humanStepAvail(p, k - 1, K, gStar, avail);
			if (avail.open(k, 0)) pickGreedy(p, 'a', k, A_RANGE, gStar, K, n0, n0 + 1);
			if (avail.open(k, 1)) pickGreedy(p, 'b', k, B_RANGE, gStar, K, n0 + 1, n1);
			if (avail.open(k, 2)) pickGreedy(p, 'c', k, cRange(avail.cCap(k)), gStar, K, n0 + 1, n1);
		}
	}

	function humanFitAvail(gStar, K, avail) {
		const p = empty(K);
		for (let k = 0; k < K; k++) humanStepAvail(p, k, K, gStar, avail);
		return p;
	}

	// Exhaustive point-by-point proof that no allowed-type setting reaches max|Δ| < tol.
	function proveAvail(gStar, K, use, tol, avail, nodeCap) {
		const wr = config.GROW * Math.cos((2 * Math.PI) / config.PERIOD);
		const wi = config.GROW * Math.sin((2 * Math.PI) / config.PERIOD);
		const p = empty(K);
		let reach = 0, nodes = 0, capped = false;
		const aR = use.a ? A_RANGE : [0];
		const dfs = (k, u, off, slope, lvl, zr, zi) => {
			if (k > reach) reach = k;
			if (k === K) return true;
			if (++nodes > (nodeCap || 200000)) { capped = true; return false; }
			const n0 = k * S;
			const bR = (use.b && avail.open(k, 1)) ? B_RANGE : [0];
			const cR = (use.c && avail.open(k, 2)) ? cRange(avail.cCap(k)) : [0];
			for (const c of cR) {
				const rho = 1 - c / 10;
				for (const a of aR) {
					if (Math.abs(u + a + off + lvl + rho * zi - gStar[n0]) >= tol) continue;
					for (const b of bR) {
						let u2 = u + (1 - config.TAIL1) * a, lvl2 = lvl;
						const off2 = off + config.TAIL1 * a, slope2 = slope + config.SLOPE2 * b;
						let xr = rho * zr + config.WAVE2 * b * Math.abs(b), xi = rho * zi;
						let ok = true;
						for (let d = 0; d < S; d++) {
							if (d > 0 && Math.abs(u2 + off2 + lvl2 + xi - gStar[n0 + d]) >= tol) { ok = false; break; }
							u2 *= config.R1; lvl2 += slope2;
							const t = xr * wr - xi * wi; xi = xr * wi + xi * wr; xr = t;
						}
						if (!ok) continue;
						p.a[k] = a; p.b[k] = b; p.c[k] = c;
						if (dfs(k + 1, u2, off2, slope2, lvl2, xr, xi)) return true;
						if (capped) return false;
					}
				}
			}
			p.a[k] = p.b[k] = p.c[k] = 0;
			return false;
		};
		const found = dfs(0, 0, 0, 0, 0, 0, 0);
		return { found: found ? copy(p) : null, reach, complete: !capped };
	}


	function analyze(level, design, opts) {
		opts = opts || {};
		const { K, gStar } = level;
		const avail = availability(design);
		const only1 = fitAll(gStar, K, { a: true }, NO_AVAIL);
		const only12 = fitAll(gStar, K, { a: true, b: true }, avail);
		const all = fitAll(gStar, K, { a: true, b: true, c: true }, avail);
		const humanAvail = { open: avail.open, cCap: k => Math.round((design.preset.mg[k]?.strength || 0) * (design.preset.mg[k]?.solve ?? 1)) };
		const humanP = humanFitAvail(gStar, K, humanAvail);
		const eOnly1 = errors(run(only1, K).g, gStar);
		const eOnly12 = errors(run(only12, K).g, gStar);
		const eAll = errors(run(all, K).g, gStar);
		const eHuman = errors(run(humanP, K).g, gStar);
		const gH = run(humanP, K).g;
		let won = 0;
		for (let k = 0; k < K; k++) {
			let mx = 0;
			for (let n = k * S; n < (k + 1) * S; n++) mx = Math.max(mx, Math.abs(gH[n] - gStar[n]));
			if (mx < config.TOL) won++;
		}
		const humanSegWin = won / K;
		// Balance properties (reported and rule-checked separately, not folded into difficulty):
		const subsetFail = (eOnly1.max >= config.MIN_GAP ? 0.5 : 0) + (eOnly12.max >= config.MIN_GAP ? 0.5 : 0);
		const mgNorm = clamp(eOnly12.max / (eOnly12.max + eAll.max + 1e-9), 0, 1);
		// Difficulty is a heuristic solver residual, not calibrated player difficulty.
		// This uncalibrated solver proxy is not a measured player failure probability.
		const difficulty = clamp(eHuman.max / HUMAN_SCALE, 0, 1);
		// Reproducing a generated target is only a witness when every action is legal.
		const prescribedLegal = ['a', 'b', 'c'].every((key, type) => level.sol[key].every((v, k) =>
			v === 0 || (avail.open(k, type) && (type !== 2 || v <= avail.cCap(k)))));
		const solErr = errors(run(level.sol, K).g, gStar).max;
		const solvable = (prescribedLegal && solErr < config.TOL) || eAll.max < config.TOL;
		const out = {
			K, N: K * S, only1max: eOnly1.max, only12max: eOnly12.max, allmax: eAll.max,
			humanmax: eHuman.max, humanSegWin, subsetFail, mgNorm, difficulty,
			solvable, prescribedLegal, solErr, solvability: solvable ? 'witness' : 'unknown', humanParams: humanP, solParams: level.sol,
		};
		if (opts.proof !== false) {
			out.proof1 = proveAvail(gStar, K, { a: true }, config.MIN_GAP, NO_AVAIL);
			out.proof12 = proveAvail(gStar, K, { a: true, b: true }, config.MIN_GAP, avail);
		}
		return out;
	}


	function recommend(a, design) {
		const recs = [];
		const t = design.target || {};
		const target = (t.difficulty != null) ? t.difficulty : 0.55;
		const band = (t.band != null) ? t.band : 0.18;
		const lo = target - band, hi = target + band;
		const hasMg = (design.preset.mg || []).some(m => m.open);

		// Report conflicts without silently moving authored actions.
		if (!a.prescribedLegal) {
			recs.push({ id: 'prescribed-unavailable', severity: 'high', title: 'Prescribed sequence uses unavailable actions',
				detail: `Allow the prescribed actions at their fixed points, or explicitly revise the preset. A failed heuristic fit is not proof of impossibility.` });
		}
		// Balance: 1st alone reaches it -> the level needs a 2nd-driven wave later tools must cancel.
		if (t.balance !== false && a.only1max < config.MIN_GAP) {
			recs.push({ id: 'balance-1st', severity: 'med', title: '1st adjustment alone reaches the target',
				detail: `Heuristic fit without 2nd/3rd max |Δ| = ${a.only1max.toFixed(3)} < ${config.MIN_GAP}. Add a wave only later tools can cancel (stronger 2nd adj) or a minigame.` });
		}
		// Balance: 1st+2nd reaches it -> the minigame must actually be required.
		if (t.balance !== false && a.only12max < config.MIN_GAP) {
			recs.push({ id: 'balance-12', severity: 'med', title: 'Subset fit suggests the minigame may be optional',
				detail: `Heuristic 1st+2nd fit reaches max |Δ| = ${a.only12max.toFixed(3)} < ${config.MIN_GAP}. Add a wave only the 3rd filter can damp, and strengthen the minigame role.` });
		}
		// Balance: minigame exists but barely changes the result.
		const mgMin = (t.mgEssentialMin != null) ? t.mgEssentialMin : 0.4;
		if (hasMg && a.only12max >= config.MIN_GAP && (a.only12max - a.allmax) < mgMin) {
			recs.push({ id: 'mg-weak', severity: 'low', title: 'Minigame has little effect on the result',
				detail: `Residual without minigame (${a.only12max.toFixed(3)}) barely exceeds full solve (${a.allmax.toFixed(3)}). Increase minigame correction strength, or restrict 2nd availability where its optimum is zero.` });
		}
		// A human-like heuristic is evidence, not a measured player cohort.
		if (a.humanSegWin < 0.4 && a.difficulty >= lo) {
			recs.push({ id: 'too-hard', severity: 'high', title: 'Human-like heuristic misses many points',
				detail: `Human-like heuristic solves ${Math.round(a.humanSegWin * 100)}% of segments. Allow 2nd at more points or raise expected minigame completion. Keep story locks unchanged.` });
		}
		// Difficulty: well below the band but already needs all tools -> tighten.
		if (a.solvable && a.only1max >= config.MIN_GAP && a.difficulty < lo) {
			recs.push({ id: 'too-easy', severity: 'med', title: 'Solver difficulty proxy is below target',
				detail: `Difficulty ${a.difficulty.toFixed(2)} < ${lo.toFixed(2)}. Add 2nd-wave content, make minigames harder to solve, or restrict availability.` });
		}
		// Difficulty: above the band -> loosen.
		if (a.difficulty > hi) {
			recs.push({ id: 'above-band', severity: 'med', title: 'Above the target difficulty band',
				detail: `Difficulty ${a.difficulty.toFixed(2)} > ${hi.toFixed(2)}. Loosen availability or ease minigames.` });
		}
		return recs;
	}


	function report(level, a, design) {
		const L = [];
		const u = design.unlock || {};
		L.push(`Level: ${level.K} points x ${S} steps = ${level.N} samples`);
		L.push(`Availability (zero-based): 1st always · 2nd ${design.second ? design.second.map(v => +v).join(',') : 'from point ' + (u.bFrom ?? 2)} · minigames ${design.preset.mg.map(m => +m.open).join(',')}`);
		L.push(`Solvability: ${a.solvable ? 'legal witness found' : 'unknown'}; prescribed sequence legal: ${a.prescribedLegal ? 'yes' : 'no'}; heuristic fit max |Δ| = ${a.allmax.toFixed(3)}`);
		L.push(`Heuristic subset fit max |Δ|:  1st only = ${a.only1max.toFixed(3)}   1st+2nd = ${a.only12max.toFixed(3)}   (rule: must stay >= ${config.MIN_GAP})`);
		L.push(`Human-like solver: segment win ${Math.round(a.humanSegWin * 100)}%  max |Δ| = ${a.humanmax.toFixed(3)}`);
		if (a.proof1) L.push(`Proof 1st-alone impossible: ${a.proof1.complete ? (a.proof1.found ? 'subset solution found' : 'certified') : 'capped'}`);
		if (a.proof12) L.push(`Proof 1st+2nd impossible: ${a.proof12.complete ? (a.proof12.found ? 'subset solution found' : 'certified') : 'capped'}`);
		L.push(`Difficulty proxy (uncalibrated): ${a.difficulty.toFixed(2)}  (target ${(design.target && design.target.difficulty != null ? design.target.difficulty : 0.55).toFixed(2)} +/- ${(design.target && design.target.band != null ? design.target.band : 0.18).toFixed(2)})`);
		L.push(`Minigame essentiality: ${a.mgNorm.toFixed(2)}`);
		return L.join('\n');
	}

	function levelCurves(level) {
		return { base: level.base.slice(), target: level.target.slice(), gStar: level.gStar.slice(), sol: level.sol };
	}

	const api = {
		CFG: config, defaultDesign, makeLevelFromPreset, effectiveParams, availability, validateDesign,
		fitAll, humanFitAvail, proveAvail, analyze, recommend, report, levelCurves, cloneDesign,
	};

	return api;
}

if (typeof module !== 'undefined' && module.exports) module.exports = playgroundDesigner();
