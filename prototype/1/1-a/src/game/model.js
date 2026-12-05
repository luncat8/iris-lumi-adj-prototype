// owns: curve model — constants, effect kernels, evaluate, colors, formatting
// edit for: N/TOL/ranges, effect formulas

// Точки x = 0..N-1. Каждая настройка действует только в будущее (x >= точки).
// Результат = начальная + сумма вкладов, где вклад точки j:
//   1я: v1·w1(x-j)            — полный эффект в точке, спад ~10x за 3 шага, хвост 10%
//   2я: v2·w2(x-j)            — в точке 0, дальше тренд 0.05·d + растущие колебания
//   3я: s·фиксация накопленного сдвига со следующей точки (см. evaluate)

const N = 12;
const TOL = 0.15; // |цель - результат| <= TOL → точка совпала

const R1 = { min: -4, max: 4, step: 0.5 };
const R2 = { min: -3, max: 3, step: 0.1 };
const R3 = { min: 0, max: 0.6, step: 0.1 };

const TYPE_COLORS = { v1: "#e07a1f", v2: "#3b6fb6", s: "#c2417a" };
const TYPE_NAMES = { v1: "1я · Импульс", v2: "2я · Волна", s: "3я · Стабилизатор" };
/** Те же цвета, затемнённые до контраста 4.5:1 — для текста на белом. */
const TYPE_TEXT = { v1: "#b8570a", v2: "#3b6fb6", s: "#c2417a" };

function emptyParams() {
	return { v1: new Array(N).fill(0), v2: new Array(N).fill(0), s: new Array(N).fill(0) };
}

const ONE_A_W1 = Float64Array.from({ length: N }, (_, d) => 0.1 + 0.9 * Math.exp(-(d * d) / 1.96));
const ONE_A_W2 = Float64Array.from({ length: N }, (_, d) => d <= 0 ? 0 : 0.35 * d + 0.65 * Math.sin(1.1 * d) * Math.sqrt(d));

/** Ядро 1й настройки: w1(0)=1, к d=3 падает до ~0.11, далее асимптота 0.1. */
function w1(d) {
	return d >= 0 && d < N && (d | 0) === d ? ONE_A_W1[d] : 0.1 + 0.9 * Math.exp(-(d * d) / 1.96);
}

/** Ядро 2й настройки: начинается со следующей точки; тренд + колебания с растущей амплитудой. */
function w2(d) {
	if (d <= 0) return 0;
	return d < N && (d | 0) === d ? ONE_A_W2[d] : 0.35 * d + 0.65 * Math.sin(1.1 * d) * Math.sqrt(d);
}

function evaluate(p, initial) {
	const c1 = new Array(N).fill(0);
	const c2 = new Array(N).fill(0);
	const shift = new Array(N).fill(0);
	for (let j = 0; j < N; j++) {
		const a1 = p.v1[j];
		const a2 = p.v2[j];
		for (let x = j; x < N; x++) {
			const d = x - j;
			if (a1 !== 0) {
				const v = a1 * w1(d);
				c1[x] += v;
				shift[x] += v;
			}
			if (a2 !== 0) {
				const v = a2 * w2(d);
				c2[x] += v;
				shift[x] += v;
			}
		}
		// 3я: фиксируем накопленный сдвиг (всё, что настроено до точки j включительно)
		const s = p.s[j];
		if (s > 0) {
			const hold = shift[j];
			for (let x = j + 1; x < N; x++) shift[x] = (1 - s) * shift[x] + s * hold;
		}
	}
	const c3 = shift.map((v, x) => v - c1[x] - c2[x]);
	const result = shift.map((v, x) => initial[x] + v);
	return { c1, c2, c3, shift, result };
}

/** Цвет отклонения: зелёный (совпало) → жёлтый → красный. */
function devColor(delta) {
	const t = Math.min(1, Math.max(0, (Math.abs(delta) - TOL) / (8 - TOL)));
	return `hsl(${Math.round(145 - 145 * t)} 68% 40%)`;
}

const isMatch = (delta) => Math.abs(delta) <= TOL;

function niceTicks(lo, hi, target = 5) {
	const span = hi - lo || 1;
	const rawStep = span / target;
	const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
	const norm = rawStep / mag;
	const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
	const ticks = [];
	for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Number(t.toFixed(6)));
	return ticks;
}

const fmtSigned = (v) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;

function fmtPlain(v) {
	const r = Math.round(v * 10) / 10;
	return r < 0 ? `−${Math.abs(r).toFixed(1)}` : r.toFixed(1);
}

if (typeof module !== "undefined") {
	module.exports = {
		N, TOL, R1, R2, R3, TYPE_COLORS, TYPE_NAMES, TYPE_TEXT,
		emptyParams, w1, w2, evaluate, devColor, isMatch, niceTicks, fmtSigned, fmtPlain,
	};
}
