// owns: puzzle generation and solvability checks
// edit for: target construction, check strategy, difficulty filters

const clean = (v) => Math.round(v * 1000) / 1000;

function maxAbs(a) {
	let m = 0;
	let at = 0;
	for (let i = 0; i < a.length; i++) {
		const b = Math.abs(a[i]);
		if (b > m) {
			m = b;
			at = i;
		}
	}
	return { m, at };
}

function randomInitial(r) {
	const a1 = between(r, 1.6, 3);
	const f1 = between(r, 0.3, 0.6);
	const p1 = between(r, 0, Math.PI * 2);
	const a2 = between(r, 0.8, 1.6);
	const f2 = between(r, 0.8, 1.3);
	const p2 = between(r, 0, Math.PI * 2);
	const a3 = between(r, 0.3, 0.7);
	const f3 = between(r, 1.5, 2.2);
	const p3 = between(r, 0, Math.PI * 2);
	const trend = between(r, -0.3, 0.3);
	return Array.from(
		{ length: N },
		(_, x) => clean(a1 * Math.sin(f1 * x + p1) + a2 * Math.cos(f2 * x + p2) + a3 * Math.sin(f3 * x + p3) + trend * x),
	);
}

/**
 * Решение = фаза «убегания» (1я + 2я + 3я) + переменная фаза.
 * Тренд 2й и удержание 3й уводят цель дальше досягаемости 1й (±4) и 1й+3й (s <= 0.6),
 * а растущая волна 2й не укладывается в диапазон без стабилизатора 3й.
 */
function randomSolution(r) {
	const p = emptyParams();
	const dir = r() < 0.5 ? -1 : 1;
	let sign = dir;
	for (let j = 0; j < N; j++) {
		if (j < 4) {
			p.v1[j] = snapTo(dir * between(r, 2.5, 4), R1.step);
			p.v2[j] = snapTo(dir * between(r, 2.2, 3), R2.step);
			p.s[j] = j >= 2 ? snapTo(between(r, 0.5, 0.6), R3.step) : 0;
			continue;
		}
		if (r() > 0.45) sign = -sign;
		p.v1[j] = r() < 0.25 ? 0 : snapTo(sign * between(r, 0.5, 3.5), R1.step);
		p.v2[j] = r() < 0.35 ? 0 : snapTo(between(r, -2.5, 2.5), R2.step);
		p.s[j] = r() < 0.3 ? 0 : snapTo(between(r, 0.3, 0.6), R3.step);
	}
	return p;
}

/**
 * При заданных 2й и 3й единственный способ совместить все точки — 1я определяется
 * треугольной системой (в своей точке 1я действует 1:1). Возвращает нужные v1.
 */
function greedyV1(target, initial, p) {
	const v1 = new Array(N).fill(0);
	const shift = new Array(N).fill(0);
	for (let i = 0; i < N; i++) {
		const a2 = p.v2[i];
		if (a2 !== 0) for (let x = i; x < N; x++) shift[x] += a2 * w2(x - i);
		const need = target[i] - initial[i] - shift[i];
		v1[i] = need;
		for (let x = i; x < N; x++) shift[x] += need * w1(x - i);
		const s = p.s[i];
		if (s > 0) {
			const hold = shift[i];
			for (let x = i + 1; x < N; x++) shift[x] = (1 - s) * shift[x] + s * hold;
		}
	}
	return v1;
}

const ONE_A_SHIFT = new Float64Array(N);

function greedyV1Max(target, initial, p) {
	ONE_A_SHIFT.fill(0);
	let m = 0, at = 0;
	for (let i = 0; i < N; i++) {
		const a2 = p.v2[i];
		if (a2 !== 0) for (let x = i + 1; x < N; x++) ONE_A_SHIFT[x] += a2 * w2(x - i);
		const need = target[i] - initial[i] - ONE_A_SHIFT[i];
		const a = Math.abs(need);
		if (a > m) { m = a; at = i; }
		if (need !== 0) for (let x = i; x < N; x++) ONE_A_SHIFT[x] += need * w1(x - i);
		const s = p.s[i];
		if (s > 0) {
			const hold = ONE_A_SHIFT[i];
			for (let x = i + 1; x < N; x++) ONE_A_SHIFT[x] = (1 - s) * ONE_A_SHIFT[x] + s * hold;
		}
	}
	return { m, at };
}

const MARGIN = 0.8; // требуемый запас по max|1я| сверх R1.max = 4
const mk = (m, at, attempts) => ({ passable: m <= R1.max + 1e-9, bestMaxAbs: m, atX: at, attempts });

/** Только 1я: решение единственно → проверка точная. */
function checkOnly1(target, initial) {
	const { m, at } = greedyV1Max(target, initial, emptyParams());
	return mk(m, at, 1);
}

/** Минимизируем max|1я| по вектору v2 (s = 0): старт из решения/нуля + случайные рестарты + покоординатный спуск. */
function checkOnly12(target, initial, solution, r) {
	let best = checkOnly1(target, initial);
	let attempts = 1;
	const consider = (p) => {
		const { m, at } = greedyV1Max(target, initial, p);
		attempts++;
		if (m < best.bestMaxAbs) best = mk(m, at, 0);
	};
	const pSol = emptyParams();
	pSol.v2 = [...solution.v2];
	consider(pSol);

	const RESTARTS = 10;
	const SWEEPS = 3;
	const STEP = 0.5;
	for (let k = 0; k < RESTARTS; k++) {
		const p = emptyParams();
		if (k > 0) p.v2 = p.v2.map(() => snapTo(between(r, R2.min, R2.max), STEP));
		for (let sw = 0; sw < SWEEPS; sw++) {
			for (let j = 0; j < N; j++) {
				let bestVal = p.v2[j];
				let bestM = Infinity;
				for (let v = R2.min; v <= R2.max + 1e-9; v += STEP) {
					p.v2[j] = snapTo(v, STEP);
					const { m } = greedyV1Max(target, initial, p);
					if (m < bestM) {
						bestM = m;
						bestVal = p.v2[j];
					}
				}
				p.v2[j] = bestVal;
			}
			consider(p);
		}
	}
	best.attempts = attempts;
	return best;
}

/** Проверка 1я + 3я без 2й (перебор паттернов s <= R3.max). */
function checkOnly13(target, initial, r) {
	let best = checkOnly1(target, initial);
	let attempts = 1;
	const consider = (p) => {
		const { m, at } = greedyV1Max(target, initial, p);
		attempts++;
		if (m < best.bestMaxAbs) best = mk(m, at, 0);
	};
	const full = emptyParams();
	full.s = full.s.map(() => R3.max);
	consider(full);
	const half = emptyParams();
	half.s = half.s.map(() => R3.max * 0.5);
	consider(half);
	const opts = [0, R3.max * 0.5, R3.max];
	for (let k = 0; k < 80; k++) {
		const p = emptyParams();
		p.s = p.s.map(() => opts[Math.floor(r() * 3)]);
		consider(p);
	}
	best.attempts = attempts;
	return best;
}

function packPuzzle(seed, attempts, degraded, initial, target, sol, r) {
	return {
		seed,
		attempts,
		degraded,
		initial,
		target,
		solution: sol,
		checks: {
			only1: checkOnly1(target, initial),
			only12: checkOnly12(target, initial, sol, r),
			only13: checkOnly13(target, initial, r),
			solutionMaxAbs: maxAbs(sol.v1).m,
			solutionStops: sol.s.filter((v) => v > 0).length,
		},
	};
}

function generatePuzzle(seed) {
	const r = mulberry32(seed);
	const MAX_ATTEMPTS = 40;
	const MAX_DEV = 42;
	const holder = { p: null, margin: -Infinity };

	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
		const initial = randomInitial(r);
		const sol = randomSolution(r);
		const curve = evaluate(sol, initial);
		const maxDev = maxAbs(curve.result.map((v, i) => v - initial[i])).m;
		if (maxDev > MAX_DEV) continue;

		const target = curve.result.map(clean);
		const only1 = checkOnly1(target, initial);
		if (only1.bestMaxAbs < R1.max + MARGIN) continue; // дешёвая точная проверка отсекает раньше дорогой
		const only13 = checkOnly13(target, initial, r);
		if (only13.bestMaxAbs < R1.max + MARGIN) continue;
		const only12 = checkOnly12(target, initial, sol, r);
		if (only12.bestMaxAbs < R1.max + MARGIN) continue;
		return {
			seed,
			attempts: attempt,
			degraded: false,
			initial,
			target,
			solution: sol,
			checks: {
				only1,
				only12,
				only13,
				solutionMaxAbs: maxAbs(sol.v1).m,
				solutionStops: sol.s.filter((v) => v > 0).length,
			},
		};
	}

	// Запасной вариант: берём лучшую из попыток (с пометкой).
	for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
		const initial = randomInitial(r);
		const sol = randomSolution(r);
		const target = evaluate(sol, initial).result.map(clean);
		const only1 = checkOnly1(target, initial);
		const margin = only1.bestMaxAbs - R1.max;
		if (margin > holder.margin) {
			const only13 = checkOnly13(target, initial, r);
			const only12 = checkOnly12(target, initial, sol, r);
			holder.margin = Math.min(margin, only12.bestMaxAbs - R1.max, only13.bestMaxAbs - R1.max);
			holder.p = {
				seed,
				attempts: MAX_ATTEMPTS + attempt,
				degraded: true,
				initial,
				target,
				solution: sol,
				checks: {
					only1,
					only12,
					only13,
					solutionMaxAbs: maxAbs(sol.v1).m,
					solutionStops: sol.s.filter((v) => v > 0).length,
				},
			};
		}
	}
	if (holder.p) return holder.p;

	const initial = randomInitial(r);
	const solution = randomSolution(r);
	const target = evaluate(solution, initial).result.map(clean);
	return packPuzzle(seed, MAX_ATTEMPTS * 2, true, initial, target, solution, r);
}

if (typeof module !== "undefined") module.exports = { generatePuzzle, greedyV1 };
