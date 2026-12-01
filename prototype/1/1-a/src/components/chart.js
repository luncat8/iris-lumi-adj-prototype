// owns: chart svg render + point hover/select hit-testing
// edit for: drawn series, geometry constants

const CHART_W = 960;
const CHART_H = 380;
const CHART_ML = 52;
const CHART_MR = 20;
const CHART_MT = 24;
const CHART_MB = 36;

// геометрия считается один раз: константы, зависящие только от N
let chartGeomCache = null;
function chartGeom() {
	if (!chartGeomCache) {
		const cellW = (CHART_W - CHART_ML - CHART_MR) / N;
		chartGeomCache = {
			cellW,
			xAt: (i) => CHART_ML + (i + 0.5) * cellW,
			padL: (CHART_ML / CHART_W) * 100 + "%",
			padR: (CHART_MR / CHART_W) * 100 + "%",
		};
	}
	return chartGeomCache;
}

function chartSeriesPts(arr, yAt) {
	const { xAt } = chartGeom();
	return arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
}

function renderChart(root, a) {
	const { cellW, xAt } = chartGeom();
	const all = [...a.initial, ...a.target, ...a.result];
	let lo = Math.min(...all);
	let hi = Math.max(...all);
	if (hi - lo < 6) {
		const c = (hi + lo) / 2;
		lo = c - 3;
		hi = c + 3;
	}
	const pad = (hi - lo) * 0.1;
	lo -= pad;
	hi += pad;
	const plotH = CHART_H - CHART_MT - CHART_MB;
	const yAt = (v) => CHART_MT + ((hi - v) / (hi - lo)) * plotH;
	const ticks = niceTicks(lo, hi, 6);
	const delta = a.target.map((t, i) => t - a.result[i]);
	const band = (i) => xAt(i) - cellW / 2;
	const right = CHART_W - CHART_MR;

	let tipY = 0;
	if (a.hoverX !== null) {
		tipY = yAt(a.result[a.hoverX]) - 14;
		if (tipY - 22 < CHART_MT) tipY = yAt(a.result[a.hoverX]) + 34;
	}

	let s = `<svg viewBox="0 0 ${CHART_W} ${CHART_H}" class="chart-svg">`;
	s += `<defs><marker id="arrow-imp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${TYPE_COLORS.v1}"/></marker></defs>`;

	// выбранная / наведённая колонка
	s += `<rect x="${band(a.selectedX)}" y="${CHART_MT}" width="${cellW}" height="${plotH}" fill="#1f2937" opacity="0.06"/>`;
	if (a.hoverX !== null && a.hoverX !== a.selectedX) {
		s += `<rect x="${band(a.hoverX)}" y="${CHART_MT}" width="${cellW}" height="${plotH}" fill="#1f2937" opacity="0.035"/>`;
	}

	for (const t of ticks) {
		const y = yAt(t);
		s += `<line x1="${CHART_ML}" x2="${right}" y1="${y}" y2="${y}" stroke="${t === 0 ? "#9ca3af" : "#e5e2da"}" stroke-width="${t === 0 ? 1.25 : 1}"/>`;
		s += `<text x="${CHART_ML - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="#6b7280" class="tnum">${t}</text>`;
	}

	// линии-указатели стабилизации
	for (let i = 0; i < N; i++) {
		const sv = a.s[i];
		if (sv > 0) {
			s += `<line x1="${xAt(i)}" x2="${xAt(i)}" y1="${CHART_MT}" y2="${CHART_H - CHART_MB}" stroke="${TYPE_COLORS.s}" stroke-dasharray="3 4" opacity="${0.15 + 0.4 * sv}"/>`;
		}
	}

	if (a.show.initial) {
		s += `<polyline points="${chartSeriesPts(a.initial, yAt)}" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-dasharray="6 5" stroke-linejoin="round"/>`;
	}

	if (a.show.target) {
		s += `<polyline points="${chartSeriesPts(a.target, yAt)}" fill="none" stroke="#111827" stroke-width="2" stroke-linejoin="round"/>`;
		for (let i = 0; i < N; i++) {
			s += `<circle cx="${xAt(i)}" cy="${yAt(a.target[i])}" r="3.5" fill="#fff" stroke="#111827" stroke-width="1.5"/>`;
		}
	}

	if (a.show.result) {
		s += `<polyline points="${chartSeriesPts(a.result, yAt)}" fill="none" stroke="#475569" stroke-width="2.5" stroke-linejoin="round"/>`;
		// стрелки импульсов (1я) в точках
		for (let i = 0; i < N; i++) {
			if (Math.abs(a.v1[i]) >= 0.05) {
				s += `<line x1="${xAt(i)}" x2="${xAt(i)}" y1="${yAt(a.result[i] - a.v1[i])}" y2="${yAt(a.result[i])}" stroke="${TYPE_COLORS.v1}" stroke-width="2" marker-end="url(#arrow-imp)" opacity="0.9"/>`;
			}
		}
		// отклонения: результат → цель
		for (let i = 0; i < N; i++) {
			if (Math.abs(delta[i]) >= 0.05) {
				const c = devColor(delta[i]);
				s += `<line x1="${xAt(i)}" x2="${xAt(i)}" y1="${yAt(a.result[i])}" y2="${yAt(a.target[i])}" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity="0.85"/>`;
				s += `<line x1="${xAt(i) - 5}" x2="${xAt(i) + 5}" y1="${yAt(a.target[i])}" y2="${yAt(a.target[i])}" stroke="${c}" stroke-width="2"/>`;
			}
		}
		for (let i = 0; i < N; i++) {
			const r = a.hoverX === i || a.selectedX === i ? 7 : 6;
			s += `<circle cx="${xAt(i)}" cy="${yAt(a.result[i])}" r="${r}" fill="${devColor(delta[i])}" stroke="#fff" stroke-width="1.5"/>`;
		}
	}

	// маркеры стабилизации (3я)
	for (let i = 0; i < N; i++) {
		const sv = a.s[i];
		if (sv > 0) {
			const y = CHART_H - CHART_MB;
			s += `<polygon points="${xAt(i)},${y - 12} ${xAt(i) - 6},${y - 2} ${xAt(i) + 6},${y - 2}" fill="${TYPE_COLORS.s}" opacity="${0.35 + 0.65 * sv}"/>`;
		}
	}

	for (let i = 0; i < N; i++) {
		const on = i === a.selectedX;
		s += `<text x="${xAt(i)}" y="${CHART_H - CHART_MB + 18}" text-anchor="middle" font-size="12" fill="${on ? "#1f2937" : "#6b7280"}" font-weight="${on ? 600 : 400}">${i}</text>`;
	}

	// подсказка Δ
	if (a.hoverX !== null) {
		s += `<g transform="translate(${xAt(a.hoverX)},${tipY})" pointer-events="none">`;
		s += `<rect x="-36" y="-20" width="72" height="20" rx="5" fill="#fff" stroke="#e5e2da"/>`;
		s += `<text x="0" y="-6" text-anchor="middle" font-size="12" font-weight="600" fill="${devColor(delta[a.hoverX])}" class="tnum">Δ ${fmtSigned(delta[a.hoverX])}</text>`;
		s += `</g>`;
	}

	s += "</svg>";
	root.innerHTML = s;
}

// слушатели вешаются один раз на контейнер — innerHTML внутри переживает перерисовку
function initChart(root, o) {
	let lastHover = null;
	root.addEventListener("mousemove", (e) => {
		const b = root.getBoundingClientRect();
		if (!b.width) return;
		const px = ((e.clientX - b.left) / b.width) * CHART_W;
		const { cellW } = chartGeom();
		const i = Math.floor((px - CHART_ML) / cellW);
		const idx = i >= 0 && i < N ? i : null;
		if (idx !== lastHover) {
			lastHover = idx;
			o.onHover(idx);
		}
	});
	root.addEventListener("mouseleave", () => {
		if (lastHover !== null) {
			lastHover = null;
			o.onHover(null);
		}
	});
	root.addEventListener("click", (e) => {
		const b = root.getBoundingClientRect();
		if (!b.width) return;
		const px = ((e.clientX - b.left) / b.width) * CHART_W;
		const { cellW } = chartGeom();
		const i = Math.floor((px - CHART_ML) / cellW);
		if (i >= 0 && i < N) o.onSelect(i);
	});
}

if (typeof module !== "undefined") module.exports = { CHART_W, CHART_H, CHART_ML, CHART_MR, chartGeom, renderChart, initChart };
