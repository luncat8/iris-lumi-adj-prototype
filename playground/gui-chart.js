// owns: playground canvas — target/current curves, influence lines, per-point loss bars, hover readout
// edit for: curve drawing, colours, y scale

const PG_PAD_L = 52;
const PG_PAD_T = 16;
const PG_PAD_B = 16;

const pgChart = {
	canvas: null, ctx: null, w: 0, h: 0, lo: 0, hi: 1,
	hover: -1, view: { c1: true, c2: true, c3: true },
};

function chartInit(canvas) {
	pgChart.canvas = canvas;
	pgChart.ctx = canvas.getContext('2d');
	canvas.addEventListener('mousemove', e => {
		const r = canvas.getBoundingClientRect();
		const x = e.clientX - r.left;
		const N = pgChart.hoverN || 1;
		const cw = (pgChart.w - PG_PAD_L) / N;
		pgChart.hover = Math.max(0, Math.min(N - 1, Math.floor((x - PG_PAD_L) / cw)));
		pgRefreshHover();
	});
	canvas.addEventListener('mouseleave', () => { pgChart.hover = -1; pgRefreshHover(); });
}

let pgRefreshHover = () => {};
function chartHookHover(fn) { pgRefreshHover = fn; }

function chartResize() {
	const cv = pgChart.canvas, dpr = window.devicePixelRatio || 1;
	const w = cv.clientWidth, h = cv.clientHeight;
	if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
		cv.width = Math.round(w * dpr);
		cv.height = Math.round(h * dpr);
	}
	pgChart.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	pgChart.w = w;
	pgChart.h = h;
}

function chartColW(N) {
	return (pgChart.w - PG_PAD_L) / N;
}
function chartX(x, N) {
	return PG_PAD_L + (x + 0.5) * chartColW(N);
}
function chartY(v) {
	const top = PG_PAD_T, bot = pgChart.h - PG_PAD_B;
	return bot - (v - pgChart.lo) / (pgChart.hi - pgChart.lo) * (bot - top);
}

// scale fits target and current only: contributions may run off-screen by design
function chartRange(engine, ev) {
	const N = engine.N, t = engine.session.target, y = ev.result;
	let lo = 0, hi = 0;
	for (let x = 0; x < N; x++) {
		lo = Math.min(lo, t[x], y[x]);
		hi = Math.max(hi, t[x], y[x]);
	}
	const pad = Math.max(0.5, (hi - lo) * 0.08);
	pgChart.lo = lo - pad;
	pgChart.hi = hi + pad;
	pgChart.hoverN = N;
}

function chartDraw(engine, ev) {
	chartResize();
	chartRange(engine, ev);
	const ctx = pgChart.ctx;
	ctx.clearRect(0, 0, pgChart.w, pgChart.h);
	chartBands(engine);
	ctx.save();
	ctx.beginPath();
	ctx.rect(PG_PAD_L, 0, pgChart.w - PG_PAD_L, pgChart.h);
	ctx.clip();
	chartInfl(ev);
	chartTarget(engine);
	chartCurrent(engine, ev);
	chartLossBars(engine, ev);
	ctx.restore();
	chartAxis();
	chartHover(engine, ev);
	chartLegend();
}

function chartBands(engine) {
	const ctx = pgChart.ctx, N = engine.N, cw = chartColW(N);
	for (let x = 0; x < N; x++) {
		ctx.fillStyle = x % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.015)';
		ctx.fillRect(PG_PAD_L + x * cw, 0, cw, pgChart.h);
	}
}

function chartInfl(ev) {
	const ctx = pgChart.ctx, N = pgChart.hoverN;
	const cols = [['c1', PG_COLORS.c1], ['c2', PG_COLORS.c2], ['c3', PG_COLORS.c3]];
	for (const [key, color] of cols) {
		if (!pgChart.view[key]) continue;
		const arr = ev.infl[key];
		ctx.strokeStyle = color;
		ctx.lineWidth = 1;
		ctx.setLineDash([4, 3]);
		ctx.beginPath();
		for (let x = 0; x < N; x++) {
			const py = Math.max(-1e4, Math.min(1e4, chartY(arr[x])));
			if (x === 0) ctx.moveTo(chartX(x, N), py);
			else ctx.lineTo(chartX(x, N), py);
		}
		ctx.stroke();
		ctx.setLineDash([]);
	}
}

function chartTarget(engine) {
	const ctx = pgChart.ctx, N = engine.N, t = engine.session.target;
	ctx.strokeStyle = PG_COLORS.target;
	ctx.lineWidth = 2;
	ctx.beginPath();
	for (let x = 0; x < N; x++) {
		const py = chartY(t[x]);
		if (x === 0) ctx.moveTo(chartX(x, N), py);
		else ctx.lineTo(chartX(x, N), py);
	}
	ctx.stroke();
}

function chartCurrent(engine, ev) {
	const ctx = pgChart.ctx, N = engine.N, y = ev.result;
	ctx.lineWidth = 2.5;
	for (let x = 1; x < N; x++) {
		const l = Math.max(pointLoss(engine, ev, x - 1), pointLoss(engine, ev, x));
		ctx.strokeStyle = lossColor(l);
		ctx.beginPath();
		ctx.moveTo(chartX(x - 1, N), chartY(y[x - 1]));
		ctx.lineTo(chartX(x, N), chartY(y[x]));
		ctx.stroke();
	}
	for (let x = 0; x < N; x++) {
		ctx.fillStyle = lossColor(pointLoss(engine, ev, x));
		ctx.beginPath();
		ctx.arc(chartX(x, N), chartY(y[x]), 3.5, 0, Math.PI * 2);
		ctx.fill();
	}
}

// thin loss bar under each x (1-c idea), colored by that point's normalized error
function chartLossBars(engine, ev) {
	const ctx = pgChart.ctx, N = engine.N, cw = chartColW(N);
	const top = pgChart.h - PG_PAD_B;
	for (let x = 0; x < N; x++) {
		ctx.fillStyle = lossColor(pointLoss(engine, ev, x));
		ctx.fillRect(PG_PAD_L + x * cw + cw * 0.2, top - 6, cw * 0.6, 5);
	}
}

function chartAxis() {
	const ctx = pgChart.ctx, span = pgChart.hi - pgChart.lo;
	const raw = span / 6, mag = Math.pow(10, Math.floor(Math.log10(raw)));
	const step = raw / mag < 2 ? mag : raw / mag < 5 ? 2 * mag : 5 * mag;
	ctx.font = '10px ui-monospace, monospace';
	ctx.textAlign = 'right';
	for (let v = Math.ceil(pgChart.lo / step) * step; v <= pgChart.hi; v += step) {
		const py = chartY(v);
		ctx.strokeStyle = Math.abs(v) < step * 1e-3 ? PG_COLORS.grid : '#3a3f48';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(PG_PAD_L, py);
		ctx.lineTo(pgChart.w, py);
		ctx.stroke();
		ctx.fillStyle = PG_COLORS.axis;
		ctx.fillText(v.toFixed(step < 1 ? 1 : 0), PG_PAD_L - 6, py + 3);
	}
}

function chartHover(engine, ev) {
	const ctx = pgChart.ctx, N = engine.N;
	if (pgChart.hover < 0) return;
	const x = pgChart.hover, cw = chartColW(N);
	ctx.strokeStyle = 'rgba(255,255,255,0.35)';
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.moveTo(PG_PAD_L + x * cw + cw / 2, 0);
	ctx.lineTo(PG_PAD_L + x * cw + cw / 2, pgChart.h);
	ctx.stroke();
	const t = engine.session.target[x], y = ev.result[x], d = y - t;
	const text = `x=${x}  target=${t.toFixed(2)}  current=${y.toFixed(2)}  Δ=${d >= 0 ? '+' : ''}${d.toFixed(2)}`;
	ctx.font = '11px ui-monospace, monospace';
	ctx.textAlign = 'left';
	ctx.fillStyle = 'rgba(0,0,0,0.7)';
	ctx.fillRect(PG_PAD_L + 4, PG_PAD_T, ctx.measureText(text).width + 10, 16);
	ctx.fillStyle = '#eee';
	ctx.fillText(text, PG_PAD_L + 9, PG_PAD_T + 12);
}

function chartLegend() {
	const ctx = pgChart.ctx;
	let px = pgChart.w - 8;
	ctx.font = '11px system-ui';
	ctx.textAlign = 'right';
	const items = [['c3', PG_COLORS.c3], ['c2', PG_COLORS.c2], ['c1', PG_COLORS.c1]];
	for (let i = items.length - 1; i >= 0; i--) {
		if (!pgChart.view[items[i][0]]) continue;
		ctx.fillStyle = items[i][1];
		ctx.fillText(items[i][0], px, 12);
		px -= ctx.measureText(items[i][0]).width + 12;
	}
	ctx.fillStyle = PG_COLORS.target;
	ctx.fillText('target', px);
	px -= ctx.measureText('target').width + 12;
	ctx.fillStyle = PG_COLORS.current;
	ctx.fillText('current', px);
}

function pointLoss(engine, ev, x) {
	return Math.abs(ev.result[x] - engine.session.target[x]) / engine.tol;
}

if (typeof module !== 'undefined') module.exports = { chartInit, chartDraw, pgChart, chartHookHover };
