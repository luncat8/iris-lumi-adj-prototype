// owns: debug canvas plot (bands, target, colour-coded current, per-adj contributions), loss colour scale
// edit for: curve drawing, colours, y scale

const PLOT_PAD_L = 60;
const PLOT_PAD_T = 18, PLOT_PAD_B = 14;
const PLOT_LOSS_STEPS = 32;
const PLOT_LOSS_MAX = 8;

const plotView = { c1: true, c2: true, c3: true, beat: false, ch: 0 };
const plotDom = { canvas: null, ctx: null, w: 0, h: 0, lo: 0, hi: 1 };

const PLOT_BANDS = ['rgba(90,140,255,0.07)', 'rgba(255,200,80,0.06)', 'rgba(200,90,255,0.07)'];
const PLOT_BAND_NAMES = ['1st', '+2nd', '+3rd'];
const PLOT_CURVES = [
	{ key: 'c1', color: '#e8954a', label: 'c1 (1st)' },
	{ key: 'c2', color: '#4ac3e8', label: 'c2 (2nd)' },
	{ key: 'c3', color: '#d070e0', label: 'c3 (3rd)' },
	{ key: 'beat', color: '#8a8a8a', label: 'beat' },
];

// green below tol, yellow at 1..4 tol, red beyond: table built once, no string building while drawing
const PLOT_LOSS_COLORS = plotLossTable();

function plotLossTable() {
	const out = [];
	for (let i = 0; i <= PLOT_LOSS_STEPS; i++) {
		const l = i / PLOT_LOSS_STEPS * PLOT_LOSS_MAX;
		const hue = l < 1 ? 120 : Math.max(0, 60 - (l - 1) / 3 * 60);
		const light = l < 1 ? 55 : 55 - Math.min(10, l);
		out.push(`hsl(${hue.toFixed(0)},75%,${light.toFixed(0)}%)`);
	}
	return out;
}

function lossColor(l) {
	return PLOT_LOSS_COLORS[Math.min(PLOT_LOSS_STEPS, Math.round(l / PLOT_LOSS_MAX * PLOT_LOSS_STEPS))];
}

function plotInit(canvas) {
	plotDom.canvas = canvas;
	plotDom.ctx = canvas.getContext('2d');
}

function plotResize() {
	const cv = plotDom.canvas, dpr = window.devicePixelRatio || 1;
	const w = cv.clientWidth, h = cv.clientHeight;
	if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
		cv.width = Math.round(w * dpr);
		cv.height = Math.round(h * dpr);
	}
	plotDom.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	plotDom.w = w;
	plotDom.h = h;
}

function plotColW(N) {
	return (plotDom.w - PLOT_PAD_L) / N;
}

function plotX(x, N) {
	return PLOT_PAD_L + (x + 0.5) * plotColW(N);
}

function plotY(v) {
	const top = PLOT_PAD_T, bot = plotDom.h - PLOT_PAD_B;
	return bot - (v - plotDom.lo) / (plotDom.hi - plotDom.lo) * (bot - top);
}

// scale fits target and current only: contributions and the shadow beat may run off-screen by design
function plotRange(game) {
	const N = game.level.N, o = plotView.ch * N, t = game.level.target, y = game.run.y, V = turnVisible(game);
	let lo = 0, hi = 0;
	for (let x = 0; x < V; x++) {
		lo = Math.min(lo, t[o + x], y[o + x]);
		hi = Math.max(hi, t[o + x], y[o + x]);
	}
	const pad = Math.max(0.5, (hi - lo) * 0.08);
	plotDom.lo = lo - pad;
	plotDom.hi = hi + pad;
}

function plotDraw(game) {
	plotResize();
	plotRange(game);
	const ctx = plotDom.ctx;
	ctx.clearRect(0, 0, plotDom.w, plotDom.h);
	plotBands(game);
	plotCursor(game);
	plotAxis();
	ctx.save();
	ctx.beginPath();
	ctx.rect(PLOT_PAD_L, 0, plotDom.w - PLOT_PAD_L, plotDom.h);
	ctx.clip();
	for (const cv of PLOT_CURVES) {
		if (plotView[cv.key]) plotLine(game, cv.key === 'beat' ? game.run.beatShadow : game.run[cv.key], cv.color, 1);
	}
	plotLine(game, game.level.target, '#f2f2f2', 2);
	plotCurrent(game);
	ctx.restore();
	plotLegend();
}

function plotBands(game) {
	const ctx = plotDom.ctx, level = game.level, N = level.N, cw = plotColW(N);
	ctx.font = '11px system-ui';
	ctx.textAlign = 'left';
	for (let x = 0; x < N; x++) {
		const b = levelBand(level, x);
		ctx.fillStyle = PLOT_BANDS[b];
		ctx.fillRect(PLOT_PAD_L + x * cw, 0, cw, plotDom.h);
		if (x > 0 && levelBand(level, x - 1) === b) continue;
		ctx.fillStyle = '#888';
		ctx.fillText(PLOT_BAND_NAMES[b], PLOT_PAD_L + x * cw + 4, 12);
	}
}

// hidden future (turn mode) is shaded, the focus column outlined
function plotCursor(game) {
	const ctx = plotDom.ctx, N = game.level.N, cw = plotColW(N), V = turnVisible(game);
	if (V < N) {
		ctx.fillStyle = 'rgba(0,0,0,0.45)';
		ctx.fillRect(PLOT_PAD_L + V * cw, 0, (N - V) * cw, plotDom.h);
	}
	ctx.strokeStyle = 'rgba(255,255,255,0.25)';
	ctx.lineWidth = 1;
	ctx.strokeRect(PLOT_PAD_L + game.cursor * cw + 0.5, 0.5, cw - 1, plotDom.h - 1);
}

function plotAxis() {
	const ctx = plotDom.ctx, span = plotDom.hi - plotDom.lo;
	const raw = span / 6, mag = Math.pow(10, Math.floor(Math.log10(raw)));
	const step = raw / mag < 2 ? mag : raw / mag < 5 ? 2 * mag : 5 * mag;
	ctx.font = '10px ui-monospace, monospace';
	ctx.textAlign = 'right';
	for (let v = Math.ceil(plotDom.lo / step) * step; v <= plotDom.hi; v += step) {
		const py = plotY(v);
		ctx.strokeStyle = Math.abs(v) < step * 1e-3 ? '#555' : '#2a2e37';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(PLOT_PAD_L, py);
		ctx.lineTo(plotDom.w, py);
		ctx.stroke();
		ctx.fillStyle = '#777';
		ctx.fillText(v.toFixed(step < 1 ? 1 : 0), PLOT_PAD_L - 6, py + 3);
	}
}

function plotLine(game, arr, color, width) {
	const ctx = plotDom.ctx, N = game.level.N, o = plotView.ch * N, V = turnVisible(game);
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
	ctx.beginPath();
	for (let x = 0; x < V; x++) {
		const py = Math.max(-1e4, Math.min(1e4, plotY(arr[o + x])));
		if (x === 0) ctx.moveTo(plotX(x, N), py);
		else ctx.lineTo(plotX(x, N), py);
	}
	ctx.stroke();
}

function plotCurrent(game) {
	const ctx = plotDom.ctx, N = game.level.N, o = plotView.ch * N, y = game.run.y, V = turnVisible(game);
	ctx.lineWidth = 2.5;
	for (let x = 1; x < V; x++) {
		ctx.strokeStyle = lossColor(Math.max(levelPointLoss(game, x - 1), levelPointLoss(game, x)));
		ctx.beginPath();
		ctx.moveTo(plotX(x - 1, N), plotY(y[o + x - 1]));
		ctx.lineTo(plotX(x, N), plotY(y[o + x]));
		ctx.stroke();
	}
	for (let x = 0; x < V; x++) {
		ctx.fillStyle = lossColor(levelPointLoss(game, x));
		ctx.beginPath();
		ctx.arc(plotX(x, N), plotY(y[o + x]), 3.5, 0, Math.PI * 2);
		ctx.fill();
	}
}

function plotLegend() {
	const ctx = plotDom.ctx;
	let px = plotDom.w - 8;
	ctx.font = '11px system-ui';
	ctx.textAlign = 'right';
	for (let i = PLOT_CURVES.length - 1; i >= 0; i--) {
		const cv = PLOT_CURVES[i];
		if (!plotView[cv.key]) continue;
		ctx.fillStyle = cv.color;
		ctx.fillText(cv.label, px, 12);
		px -= ctx.measureText(cv.label).width + 12;
	}
	ctx.fillStyle = '#f2f2f2';
	ctx.fillText('target', px, 12);
	px -= ctx.measureText('target').width + 12;
	ctx.fillStyle = PLOT_LOSS_COLORS[0];
	ctx.fillText('current', px, 12);
}

if (typeof module !== 'undefined') module.exports = { plotDraw, lossColor, plotView };
