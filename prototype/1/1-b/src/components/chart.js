// owns: chart svg — curves panel, contributions panel, colors, dx fitting
// edit for: drawn series, panel geometry, diff color scale

const DX_MIN = 12; // px per x step
const DX_MAX = 20;
const PADL = 46;
const PADR = 20;
const TOP = 8, H1 = 280, GAP = 26, H2 = 150, BOTTOM = 20;

const chartWidth = (N, dx) => PADL + (N - 1) * dx + PADR;
// stretch to the available width, but never tighter than DX_MIN (then the block scrolls sideways)
const fitDx = (N, avail) => Math.max(DX_MIN, Math.min(DX_MAX, (avail - PADL - PADR) / (N - 1)));

const COLORS = { e1: "#2563eb", e2: "#c026d3", e3: "#0891b2", target: "#16181d", base: "#8f8e87" };

// colour code for the distance from the optimum
function diffColor(d) {
	const ad = Math.abs(d);
	if (ad < CFG.TOL) return "hsl(150, 70%, 34%)";
	const t = Math.min(1, Math.sqrt(ad / 3));
	return `hsl(${Math.round(80 - 80 * t)}, 85%, ${Math.round(45 - 3 * t)}%)`;
}

function ticks(lo, hi, want) {
	const raw = (hi - lo) / want;
	const pow = Math.pow(10, Math.floor(Math.log10(raw)));
	const f = raw / pow;
	const step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
	const out = [];
	for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
	return out;
}

// шкала |Δ| в легенде: те же цвета, что и на графике
function fillLegendScale(root) {
	let html = `<span class="muted">|Δ|</span>`;
	for (const d of [0, 0.1, 0.4, 1, 2, 3]) {
		html += `<span class="dsw"><i style="background:${diffColor(d)}"></i>${d === 3 ? "3+" : d}</span>`;
	}
	root.innerHTML = html;
}

function renderChart(root, a) {
	const { level, sim, vis, activeK, dx } = a;
	const { N, K, base, target, gStar, solSim } = level;
	const W = chartWidth(N, dx);
	const xOf = (n) => PADL + n * dx;
	const top2 = TOP + H1 + GAP;
	const H = top2 + H2 + BOTTOM;

	// scales depend on the level only, so nothing jumps while sliders move
	let lo = Infinity, hi = -Infinity, m = 3;
	for (let n = 0; n < N; n++) {
		lo = Math.min(lo, base[n], target[n]);
		hi = Math.max(hi, base[n], target[n]);
		m = Math.max(m, Math.abs(gStar[n]), Math.abs(solSim.e1[n]));
	}
	const pad = Math.max(1, (hi - lo) * 0.12);
	const sc = { lo: lo - pad, hi: hi + pad, m: m * 1.3 };

	const cl = (y) => Math.max(-600, Math.min(1600, y));
	const y1 = (v) => cl(TOP + ((sc.hi - v) / (sc.hi - sc.lo)) * H1);
	const y2 = (v) => cl(top2 + H2 / 2 - (v / sc.m) * (H2 / 2));
	const line = (arr, yf) => arr.map((v, n) => `${xOf(n)},${yf(v).toFixed(1)}`).join(" ");

	const cur = sim.g.map((g, n) => base[n] + g);
	const diff = sim.g.map((g, n) => g - gStar[n]);
	const xr = W - PADR;
	const clipR = xr - PADL + 12;

	let s = `<svg width="${W}" height="${H}" style="display:block" role="img" aria-label="Кривые: цель, текущий результат и вклады настроек">`;
	s += `<defs><clipPath id="clip1"><rect x="${PADL - 6}" y="${TOP}" width="${clipR}" height="${H1}"/></clipPath>`;
	s += `<clipPath id="clip2"><rect x="${PADL - 6}" y="${top2}" width="${clipR}" height="${H2}"/></clipPath></defs>`;

	s += `<rect x="${PADL - 6}" y="${TOP}" width="${clipR}" height="${H1}" fill="#fff" stroke="#dddcd5"/>`;
	s += `<rect x="${PADL - 6}" y="${top2}" width="${clipR}" height="${H2}" fill="#fff" stroke="#dddcd5"/>`;

	// a setting only changes what is to the right of its point
	if (activeK !== null && activeK < K) {
		const ax = xOf(activeK * CFG.S);
		s += `<rect x="${ax}" y="${TOP}" width="${xr + 6 - ax}" height="${H1}" fill="#16181d" opacity="0.045"/>`;
		s += `<rect x="${ax}" y="${top2}" width="${xr + 6 - ax}" height="${H2}" fill="#16181d" opacity="0.045"/>`;
	}

	// y grid
	for (const v of ticks(sc.lo, sc.hi, 6)) {
		s += `<line x1="${PADL - 6}" x2="${xr + 6}" y1="${y1(v)}" y2="${y1(v)}" stroke="#efeee8"/>`;
		s += `<text x="${PADL - 10}" y="${y1(v) + 3}" text-anchor="end" font-size="10" fill="#6b6a65" class="num">${v}</text>`;
	}
	for (const v of ticks(-sc.m, sc.m, 4)) {
		s += `<line x1="${PADL - 6}" x2="${xr + 6}" y1="${y2(v)}" y2="${y2(v)}" stroke="${v === 0 ? "#b9b8b0" : "#efeee8"}"/>`;
		s += `<text x="${PADL - 10}" y="${y2(v) + 3}" text-anchor="end" font-size="10" fill="#6b6a65" class="num">${v}</text>`;
	}

	// adjustment points
	for (let k = 0; k < K; k++) {
		const x = xOf(k * CFG.S), on = k === activeK;
		const dash = on ? "" : ' stroke-dasharray="2 3"';
		const w = on ? ' font-weight="700"' : "";
		const fill = on ? ' fill="#16181d"' : "";
		s += `<line x1="${x}" x2="${x}" y1="${TOP}" y2="${TOP + H1}" stroke="${on ? "#16181d" : "#dddcd5"}"${dash}/>`;
		s += `<line x1="${x}" x2="${x}" y1="${top2}" y2="${top2 + H2}" stroke="${on ? "#16181d" : "#dddcd5"}"${dash}/>`;
		s += `<text x="${x}" y="${top2 + H2 + 13}" text-anchor="middle" font-size="10" fill="#6b6a65" class="num"${fill}${w}>${k * CFG.S}</text>`;
	}

	s += `<text x="${PADL}" y="${TOP + 14}" font-size="11" fill="#6b6a65">результат и цель</text>`;
	s += `<text x="${PADL}" y="${top2 + 14}" font-size="11" fill="#6b6a65">вклады настроек и Δ = результат − цель</text>`;

	// main panel
	s += `<g clip-path="url(#clip1)">`;
	for (let n = 0; n < N - 1; n++) {
		const c = diffColor(Math.max(Math.abs(diff[n]), Math.abs(diff[n + 1])));
		s += `<polygon points="${xOf(n)},${y1(cur[n])} ${xOf(n + 1)},${y1(cur[n + 1])} ${xOf(n + 1)},${y1(target[n + 1])} ${xOf(n)},${y1(target[n])}" fill="${c}" opacity="0.2"/>`;
	}
	if (vis.base) s += `<polyline points="${line(base, y1)}" fill="none" stroke="${COLORS.base}" stroke-width="1" stroke-dasharray="4 3"/>`;
	s += `<polyline points="${line(target, y1)}" fill="none" stroke="${COLORS.target}" stroke-width="1.4"/>`;
	for (let n = 0; n < N - 1; n++) {
		s += `<line x1="${xOf(n)}" y1="${y1(cur[n])}" x2="${xOf(n + 1)}" y2="${y1(cur[n + 1])}" stroke="${diffColor(Math.max(Math.abs(diff[n]), Math.abs(diff[n + 1])))}" stroke-width="2.6" stroke-linecap="round"/>`;
	}
	for (let n = 0; n < N; n++) {
		const big = n % CFG.S === 0;
		s += `<circle cx="${xOf(n)}" cy="${y1(cur[n])}" r="${big ? 3.8 : 2.2}" fill="${diffColor(diff[n])}" stroke="#fff" stroke-width="${big ? 1.2 : 0}"/>`;
	}
	s += `</g>`;

	// contributions
	s += `<g clip-path="url(#clip2)">`;
	if (vis.d) {
		for (let n = 0; n < N; n++) {
			const p1 = y2(0), p2 = y2(diff[n]);
			s += `<rect x="${xOf(n) - 2.5}" width="5" y="${Math.min(p1, p2)}" height="${Math.max(1, Math.abs(p1 - p2))}" fill="${diffColor(diff[n])}" opacity="0.75"/>`;
		}
	}
	if (vis.e1) s += `<polyline points="${line(sim.e1, y2)}" fill="none" stroke="${COLORS.e1}" stroke-width="1.5"/>`;
	if (vis.e2) s += `<polyline points="${line(sim.e2, y2)}" fill="none" stroke="${COLORS.e2}" stroke-width="1.5"/>`;
	if (vis.e3) s += `<polyline points="${line(sim.e3, y2)}" fill="none" stroke="${COLORS.e3}" stroke-width="1.5"/>`;
	s += `</g></svg>`;

	root.innerHTML = s;
}

if (typeof module !== "undefined") module.exports = { PADL, PADR, COLORS, chartWidth, fitDx, diffColor, fillLegendScale, renderChart };
