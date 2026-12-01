// owns: influence strips — per-type contribution svgs
// edit for: drawn series, strip geometry

const STRIP_H = 104;
const STRIP_MT = 22;
const STRIP_MB = 10;

function renderStrips(root, a) {
	if (!a.visible) {
		root.innerHTML = "";
		return;
	}
	const { xAt, cellW } = chartGeom();
	const series = [
		{ name: TYPE_NAMES.v1, color: TYPE_COLORS.v1, text: TYPE_TEXT.v1, data: a.c1, desc: "толчок в точке → спад → хвост 10%" },
		{ name: TYPE_NAMES.v2, color: TYPE_COLORS.v2, text: TYPE_TEXT.v2, data: a.c2, desc: "со следующей точки: тренд 0.05·d + растущие колебания" },
		{ name: TYPE_NAMES.s, color: TYPE_COLORS.s, text: TYPE_TEXT.s, data: a.c3, desc: "что добавила фиксация накопленного сдвига" },
	];
	let M = 1;
	for (const v of [...a.c1, ...a.c2, ...a.c3, ...a.needed]) M = Math.max(M, Math.abs(v));
	M *= 1.1;
	const top = M / 1.1;
	const plotH = STRIP_H - STRIP_MT - STRIP_MB;
	const yAt = (v) => STRIP_MT + ((M - v) / (2 * M)) * plotH;
	const pts = (arr) => arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
	const mTxt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
	const right = CHART_W - CHART_MR;

	let html = `<div class="strips">`;
	for (const sr of series) {
		let s = `<svg viewBox="0 0 ${CHART_W} ${STRIP_H}" class="chart-svg">`;
		s += `<rect x="${xAt(a.selectedX) - cellW / 2}" y="${STRIP_MT}" width="${cellW}" height="${plotH}" fill="#1f2937" opacity="0.05"/>`;
		for (const v of [top, -top]) {
			s += `<line x1="${CHART_ML}" x2="${right}" y1="${yAt(v)}" y2="${yAt(v)}" stroke="#ece9e1" stroke-dasharray="2 4"/>`;
		}
		s += `<line x1="${CHART_ML}" x2="${right}" y1="${yAt(0)}" y2="${yAt(0)}" stroke="#c7c3b8" stroke-width="1"/>`;
		s += `<text x="${CHART_ML - 8}" y="${yAt(top) + 4}" text-anchor="end" font-size="12" fill="#6b7280" class="tnum">${mTxt(top)}</text>`;
		s += `<text x="${CHART_ML - 8}" y="${yAt(0) + 4}" text-anchor="end" font-size="12" fill="#6b7280" class="tnum">0</text>`;
		s += `<text x="${CHART_ML - 8}" y="${yAt(-top) + 4}" text-anchor="end" font-size="12" fill="#6b7280" class="tnum">−${mTxt(top)}</text>`;

		// требуемый суммарный сдвиг
		s += `<polyline points="${pts(a.needed)}" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-dasharray="5 4" stroke-linejoin="round"/>`;

		s += `<polygon points="${xAt(0)},${yAt(0)} ${pts(sr.data)} ${xAt(N - 1)},${yAt(0)}" fill="${sr.color}" opacity="0.16"/>`;
		s += `<polyline points="${pts(sr.data)}" fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round"/>`;
		for (let i = 0; i < N; i++) {
			s += `<circle cx="${xAt(i)}" cy="${yAt(sr.data[i])}" r="${i === a.selectedX ? 4.5 : 3.5}" fill="${sr.color}" stroke="#fff" stroke-width="1.5"/>`;
		}

		s += `<text x="${CHART_ML + 8}" y="14" font-size="12" font-weight="600" fill="${sr.text}">${sr.name}</text>`;
		s += `<text x="${CHART_ML + 150}" y="14" font-size="12" fill="#6b7280">${sr.desc}</text>`;
		s += `</svg>`;
		html += s;
	}
	html += `</div>`;
	root.innerHTML = html;
}

if (typeof module !== "undefined") module.exports = { renderStrips };
