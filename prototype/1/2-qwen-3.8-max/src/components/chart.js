// owns: main chart svg — windowed curves, influences, unlock zones, click-to-select
// edit for: drawn series, chart geometry

const CH_ML = 48, CH_MR = 14, CH_MT = 18, CH_MB = 24, CH_COLW = 66, CH_H = 330;
const chartW = () => CH_ML + Q3_WIN * CH_COLW + CH_MR;

const C = {
	target: "#e8edf5",
	inf1: "#45c6f5",
	inf2: "#f5a742",
	inf3: "#c792f5",
};

const errColor = (e) =>
	e <= Q3_TOL ? "#46e08c" : e <= Q3_TOL * 2 ? "#ffd24a" : e <= Q3_TOL * 4 ? "#ff8a4c" : "#ff5468";

const fmt = (v, d = 2) => (v >= 0 ? "+" : "") + v.toFixed(d);

function renderChart(root, a) {
	const CW = chartW();
	const xs = Array.from({ length: Q3_WIN }, (_, i) => a.x0 + i);

	// масштаб по Y для видимого окна
	let lo = Infinity, hi = -Infinity;
	for (const x of xs) {
		lo = Math.min(lo, a.puzzle.target[x], a.comp.result[x]);
		hi = Math.max(hi, a.puzzle.target[x], a.comp.result[x]);
	}
	const pad = Math.max(1, (hi - lo) * 0.15);
	const yMin = lo - pad, yMax = hi + pad;

	const X = (x) => CH_ML + (x - a.x0) * CH_COLW + CH_COLW / 2;
	const Y = (y) => CH_MT + (CH_H - CH_MT - CH_MB) * (1 - (y - yMin) / (yMax - yMin));
	const path = (vals) => xs.map((x, i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(vals[x]).toFixed(1)}`).join("");

	let gridStep = 10;
	for (const s of [0.25, 0.5, 1, 2, 5]) if ((yMax - yMin) / s <= 8) { gridStep = s; break; }

	let s = `<svg viewBox="0 0 ${CW} ${CH_H}" class="chart" role="img">`;
	s += `<defs><clipPath id="plot"><rect x="${CH_ML}" y="${CH_MT}" width="${CW - CH_ML - CH_MR}" height="${CH_H - CH_MT - CH_MB}"/></clipPath></defs>`;

	// зона «решается одной 1st»
	if (a.x0 < Q3_UNLOCK2) {
		const zx = X(Math.min(Q3_UNLOCK2 - 1, a.x0 + Q3_WIN - 1)) + CH_COLW / 2;
		s += `<rect x="${CH_ML}" y="${CH_MT}" width="${zx - CH_ML}" height="${CH_H - CH_MT - CH_MB}" fill="#45c6f5" opacity="0.05"/>`;
		s += `<text x="${CH_ML + 6}" y="${CH_MT + 14}" class="svg-note" fill="#45c6f5">зона 1st — решается без 2nd/3rd</text>`;
	}

	// сетка по Y
	for (let i = 0; Math.ceil(yMin / gridStep) * gridStep + i * gridStep <= yMax; i++) {
		const v = Math.ceil(yMin / gridStep) * gridStep + i * gridStep;
		s += `<line x1="${CH_ML}" x2="${CW - CH_MR}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`;
		s += `<text x="${CH_ML - 6}" y="${Y(v) + 3}" class="svg-tick" text-anchor="end">${v.toFixed(gridStep < 1 ? 1 : 0)}</text>`;
	}

	// границы разблокировки
	for (const u of [Q3_UNLOCK2, Q3_UNLOCK3]) {
		if (u > a.x0 && u <= a.x0 + Q3_WIN - 1) {
			const ux = X(u) - CH_COLW / 2;
			s += `<line x1="${ux}" x2="${ux}" y1="${CH_MT}" y2="${CH_H - CH_MB}" class="unlock"/>`;
			s += `<text x="${ux + 4}" y="${CH_MT + 12}" class="svg-note" fill="${u === Q3_UNLOCK2 ? C.inf2 : C.inf3}">+${u === Q3_UNLOCK2 ? "2nd" : "3rd"}</text>`;
		}
	}

	// подписи X
	for (const x of xs) {
		s += `<text x="${X(x)}" y="${CH_H - CH_MB + 16}" class="svg-tick" text-anchor="middle"${a.sel === x ? ' fill="#fff"' : ""}>${x}</text>`;
	}

	s += `<g clip-path="url(#plot)">`;
	if (a.show.i1) s += `<path d="${path(a.comp.inf1)}" fill="none" stroke="${C.inf1}" stroke-width="1.3" opacity="0.75"/>`;
	if (a.show.i2) s += `<path d="${path(a.comp.inf2)}" fill="none" stroke="${C.inf2}" stroke-width="1.3" opacity="0.75"/>`;
	if (a.show.i3) s += `<path d="${path(a.comp.inf3)}" fill="none" stroke="${C.inf3}" stroke-width="1.3" opacity="0.75"/>`;
	s += `<path d="${path(a.puzzle.target)}" fill="none" stroke="${C.target}" stroke-width="2" stroke-dasharray="7 5" opacity="0.85"/>`;

	// результат: сегменты, крашенные по ошибке
	for (let i = 0; i < xs.length - 1; i++) {
		const x = xs[i];
		const e = (Math.abs(a.comp.result[x] - a.puzzle.target[x]) + Math.abs(a.comp.result[x + 1] - a.puzzle.target[x + 1])) / 2;
		s += `<line x1="${X(x)}" y1="${Y(a.comp.result[x])}" x2="${X(x + 1)}" y2="${Y(a.comp.result[x + 1])}" stroke="${errColor(e)}" stroke-width="2.6"/>`;
	}
	for (const x of xs) {
		const e = Math.abs(a.comp.result[x] - a.puzzle.target[x]);
		s += `<circle cx="${X(x)}" cy="${Y(a.comp.result[x])}" r="${a.sel === x ? 6 : 4.5}" fill="${errColor(e)}" stroke="#0e1420" stroke-width="1.5" class="pt"/>`;
	}
	s += `</g></svg>`;
	root.innerHTML = s;
}

// слушатель один раз на контейнер; координаты считаем по viewBox через ширину svg
function initChart(root, o) {
	root.addEventListener("click", (e) => {
		const svg = root.querySelector("svg");
		if (!svg) return;
		const r = svg.getBoundingClientRect();
		if (!r.width) return;
		const px = ((e.clientX - r.left) / r.width) * chartW();
		const x = Math.round((px - CH_ML - CH_COLW / 2) / CH_COLW) + o.x0();
		if (x >= o.x0() && x < o.x0() + Q3_WIN) o.onPick(x);
	});
}

if (typeof module !== "undefined") module.exports = { C, errColor, fmt, renderChart, initChart };
