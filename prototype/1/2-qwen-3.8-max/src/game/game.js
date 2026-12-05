// owns: Q3_-prefixed curve simulation, metrics, autoFit, and puzzle generation
// edit for: effect formulas, unlock rules, difficulty filters

// Кривая считается каузально, слева направо: каждая настройка влияет только
// на будущее (с собственной точки или со следующей). Между точками ничего не
// интерполируем — просто соединяем.

const Q3_N = 40;          // всего точек (кривая «длинная», рисуем окном)
const Q3_WIN = 13;        // ширина видимого окна
const Q3_UNLOCK2 = 5;     // 2nd доступна с этой точки
const Q3_UNLOCK3 = 9;     // 3rd доступна с этой точки
const Q3_TOL = 0.25;      // допуск |Δy| для «решено»

const Q3_SLOPE = 0.5;            // 2nd: наклон за шаг (+= dx*0.5)
const Q3_WAMP = 0.1;             // 2nd: амплитуда расходящихся биений (растёт ~d)
const Q3_WFRQ = 0.9;             // 2nd: частота биений, рад/шаг
const Q3_K1DECAY = Math.log(10) / 3; // 1st: спад в 10 раз за 3 шага
const Q3_BETA_K = 0.55;          // 3rd: коэф. сглаживающего фильтра (β = a3*BETA_K)

const Q3_EXP = Float64Array.from({ length: Q3_N }, (_, d) => Math.exp(-d * Q3_K1DECAY));
const Q3_WAVE = Float64Array.from({ length: Q3_N }, (_, d) => Q3_WAMP * d * Math.cos(Q3_WFRQ * d));
const Q3_zero = () => new Array(Q3_N).fill(0);

function Q3_simulateTo(a1, a2, a3, base, upto, out, env) {
	env.fill(1, 0, upto);
	let beta = 0, prev = 0;
	for (let x = 0; x < upto; x++) {
		if (a3[x] !== 0) {
			const m = 1 - a3[x];
			for (let p = 0; p < x; p++) env[p] *= m;
			beta = Math.min(0.55, a3[x] * Q3_BETA_K);
		}
		let s1 = 0, s2 = 0;
		for (let p = 0; p <= x; p++) if (a1[p] !== 0) s1 += a1[p] * Q3_EXP[x - p];
		for (let p = 0; p < x; p++) if (a2[p] !== 0) {
			const d = x - p;
			s2 += a2[p] * (Q3_SLOPE * d + Q3_WAVE[d] * env[p]);
		}
		const raw = base + s1 + s2;
		out[x] = x === 0 ? raw : beta * prev + (1 - beta) * raw;
		prev = out[x];
	}
}

// 1st: a1[p]·e^(−d·ln10/3), d = x−p ≥ 0            (сильно и локально, быстро тает)
// 2nd: a2[p]·(0.5·d + 0.1·d·cos(0.9d)·env[p]), d ≥ 1 (наклон + растущие биения)
// 3rd: в своей точке гасит биения всех более ранних 2nd (env *= 1−a3)
//      и дальше постоянно сглаживает линию: F = β·F_prev + (1−β)·raw
// inf3 = разница «с третьей настройкой» минус «без неё» — её вклад в результат.
function Q3_computeCurves(a1, a2, a3, base) {
	const res = new Array(Q3_N).fill(0);
	const inf1 = new Array(Q3_N).fill(0);
	const inf2 = new Array(Q3_N).fill(0);
	const env = new Array(Q3_N).fill(1); // затухание биений per 2nd-источник
	let beta = 0;
	let prev = 0;

	for (let x = 0; x < Q3_N; x++) {
		if (a3[x] !== 0) {
			const m = 1 - a3[x];
			for (let p = 0; p < x; p++) env[p] *= m;   // гасим биения, начатые раньше
			beta = Math.min(0.55, a3[x] * Q3_BETA_K);     // фильтр действует и дальше
		}
		let s1 = 0;
		for (let p = 0; p <= x; p++) {
			if (a1[p] !== 0) s1 += a1[p] * Q3_EXP[x - p];
		}
		let s2 = 0;
		for (let p = 0; p < x; p++) {                // эффект 2nd — со следующей точки
			if (a2[p] !== 0) {
				const d = x - p;
				s2 += a2[p] * (Q3_SLOPE * d + Q3_WAVE[d] * env[p]);
			}
		}
		inf1[x] = s1;
		inf2[x] = s2;
		const raw = base + s1 + s2;
		res[x] = x === 0 ? raw : beta * prev + (1 - beta) * raw;
		prev = res[x];
	}

	// влияние 3rd = отклонение результата от «без сглаживания/гашения»
	const no3 = Q3_computeNo3(a1, a2, base);
	const inf3 = res.map((v, i) => v - no3[i]);

	return { result: res, inf1, inf2, inf3 };
}

function Q3_computeNo3(a1, a2, base) {
	const res = new Array(Q3_N).fill(0);
	for (let x = 0; x < Q3_N; x++) {
		let s1 = 0;
		for (let p = 0; p <= x; p++) if (a1[p] !== 0) s1 += a1[p] * Q3_EXP[x - p];
		let s2 = 0;
		for (let p = 0; p < x; p++) {
			if (a2[p] !== 0) {
				const d = x - p;
				s2 += a2[p] * (Q3_SLOPE * d + Q3_WAVE[d]);
			}
		}
		res[x] = base + s1 + s2;
	}
	return res;
}

function Q3_metrics(result, target) {
	let maxErr = 0, sq = 0, inTol = 0;
	for (let i = 0; i < Q3_N; i++) {
		const e = Math.abs(result[i] - target[i]);
		if (e > maxErr) maxErr = e;
		sq += e * e;
		if (e <= Q3_TOL) inTol++;
	}
	return { label: "", maxErr, rms: Math.sqrt(sq / Q3_N), inTol };
}

// Жадный автоподбор только указанными типами настроек.
// Нужно, чтобы вживую увидеть: одним типом (и парой) задача не решается.
function Q3_autoFit(types, target, base) {
	const a1 = Q3_zero(), a2 = Q3_zero(), a3 = Q3_zero();
	for (let round = 0; round < 2; round++) {
		for (const t of types) {
			if (t === 1) {
				for (let x = 0; x < Q3_N; x++) {
					const c = Q3_computeCurves(a1, a2, a3, base);
					const need = target[x] - c.result[x];
					a1[x] = Q3_clamp(Math.round(need), -3, 3);
				}
			} else if (t === 2) {
				for (let x = Q3_UNLOCK2; x < Q3_N; x++) {
					const L = Math.max(1, Math.min(5, Q3_N - 1 - x));
					if (x + L >= Q3_N) continue; // 2nd at the final point has no future to influence
					const c = Q3_computeCurves(a1, a2, a3, base);
					const need = target[x + L] - c.result[x + L];
					a2[x] = Q3_clamp(Math.round((a2[x] + need / (Q3_SLOPE * L)) * 10) / 10, -3, 3);
				}
			} else {
				for (let x = Q3_UNLOCK3; x < Q3_N; x++) {
					let best = 0, bestScore = Infinity;
					for (let cand = 0; cand <= 0.801; cand += 0.05) {
						a3[x] = Math.round(cand * 100) / 100;
						const c = Q3_computeCurves(a1, a2, a3, base);
						let score = 0;
						const upto = Math.min(Q3_N, x + 7);
						for (let i = x; i < upto; i++) {
							const e = Math.abs(c.result[i] - target[i]);
							score += e * e;
						}
						if (score < bestScore) { bestScore = score; best = a3[x]; }
					}
					a3[x] = best;
				}
			}
		}
	}
	return { a1, a2, a3, comp: Q3_computeCurves(a1, a2, a3, base) };
}

const Q3_clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Генерация достижимой цели: цель = результат применения случайных валидных
// параметров (решение существует по построению). Плюс фильтры сложности: ни один
// тип и ни одна пара не должны сходиться жадным автоподбором — иначе перегенерируем.
// rng — внешний генератор (по умолчанию Math.random); адаптер playground подаёт seeded rng,
// чтобы равные seed воспроизводили собственную загадку qwen.
function Q3_generatePuzzle(rng = Math.random) {
	let last = null;
	for (let attempt = 0; attempt < 90; attempt++) {
		const a1 = Q3_zero(), a2 = Q3_zero(), a3 = Q3_zero();
		const base = Math.round((rng() * 4 - 2) * 2) / 2; // −2..2, шаг 0.5

		// 1st: часто, целые; в зоне 0..4 гарантируем «острые» пики (там цель
		// решается одной 1st — и только ей).
		for (let x = 0; x < Q3_N; x++) {
			if (x < 5) a1[x] = x % 2 === 0 ? Q3_rint(2, 3, rng) * (rng() < 0.5 ? -1 : 1) : Q3_rint(0, 2, rng) - 1;
			else if (rng() < 0.45) a1[x] = Q3_rint(-3, 3, rng);
		}

		// 2nd: случайное блуждание наклона с возвратом к среднему (цель не уезжает
		// в бесконечность) + обязательный «кризис» — сильный 2nd, погашенный 3rd.
		let slope = 0, lastP = Q3_UNLOCK2 - 4;
		const crisisAt = Q3_rint(7, 15, rng);
		for (let x = Q3_UNLOCK2; x < Q3_N; x++) {
			const want = x === crisisAt || (rng() < 0.26 && x - lastP >= 3);
			if (!want) continue;
			let kick;
			if (x === crisisAt) kick = (rng() < 0.5 ? -1 : 1) * (1.6 + rng() * 1.2);
			else kick = (rng() * 2.4 - 1.2) - slope;
			a2[x] = Q3_clamp(Math.round((kick / Q3_SLOPE) * 10) / 10, -3, 3);
			if (a2[x] !== 0) { slope += a2[x] * Q3_SLOPE; lastP = x; }
		}

		// 3rd: гашение после кризиса + несколько случайных
		a3[Q3_clamp(crisisAt + Q3_rint(3, 6, rng), Q3_UNLOCK3, Q3_N - 2)] = Math.round((0.45 + rng() * 0.25) * 20) / 20;
		let last3 = -9;
		for (let x = Q3_UNLOCK3; x < Q3_N; x++) {
			if (a3[x] === 0 && rng() < 0.22 && x - last3 >= 4) {
				a3[x] = Math.round((0.15 + rng() * 0.4) * 20) / 20;
			}
			if (a3[x] !== 0) last3 = x;
		}

		const target = Q3_computeCurves(a1, a2, a3, base).result;

		// фильтры: цель интересная + решение нужно из всех трёх типов
		const spread = Math.max(...target.map(v => Math.abs(v - base)));
		if (spread < 2.2) continue;

		const t = (label, types) => {
			const f = Q3_autoFit(types, target, base);
			return { ...Q3_metrics(f.comp.result, target), label };
		};
		const tests = [
			t("только 1st", [1]), t("только 2nd", [2]), t("только 3rd", [3]),
			t("1st+2nd", [1, 2]), t("1st+3rd", [1, 3]), t("2nd+3rd", [2, 3]),
		];
		const ok =
			tests[0].maxErr > Q3_TOL * 2 && tests[1].maxErr > Q3_TOL * 2 && tests[2].maxErr > Q3_TOL * 3 &&
			tests[3].maxErr > Q3_TOL * 1.5 && tests[4].maxErr > Q3_TOL * 1.5 && tests[5].maxErr > Q3_TOL * 1.5;
		const sol = Q3_metrics(Q3_computeCurves(a1, a2, a3, base).result, target);
		if (!ok || sol.maxErr > 1e-9) { last = { a1, a2, a3, base, target, tests }; continue; }
		return { a1, a2, a3, base, target, tests };
	}
	return last; // теоретически недостижимо: фильтры мягкие
}

const Q3_rint = (lo, hi, rng) => lo + Math.floor(rng() * (hi - lo + 1));

if (typeof module !== "undefined") {
	module.exports = {
		Q3_N, Q3_WIN, Q3_UNLOCK2, Q3_UNLOCK3, Q3_TOL, Q3_zero, Q3_simulateTo, Q3_computeCurves, Q3_metrics, Q3_autoFit, Q3_generatePuzzle,
	};
}
