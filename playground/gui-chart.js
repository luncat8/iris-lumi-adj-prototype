// owns: fixed-scale two-panel canvas, shared x geometry and point readout
// edit for: chart drawing, loss bars, influence visibility, hit testing

function playgroundChart(root, onActive, onResize) {
	const canvas = root.querySelector('canvas');
	const readout = root.querySelector('[data-readout]');
	const clipped = root.querySelector('[data-clipped]');
	const viewport = root.querySelector('.pg-scroll');
	const ctx = canvas.getContext('2d');
	const geometry = { left: 48, dx: 12, width: 1000, height: 456, colW: 74 };
	// stretch to the available width, but never tighter than the grid needs:
	// DX_MIN for readability, and the per-point slider row width so columns
	// never overlap (dense levels scroll sideways instead of squeezing)
	const DX_MIN = 12, SCROLL_PAD = 16, CHART_PAD = 32;
	const SLIDER_W = 20, SLIDER_GAP = 3, COL_SLACK = 8; // match style.css controls
	let session = null;
	let low = -1, high = 1, influenceMax = 3;
	const top = 20, plotHeight = 250, lowerTop = 310, lowerHeight = 116;

	function columnWidth(s) {
		let perPoint = 0;
		const counts = new Map();
		for (const control of s.controls) {
			const n = (counts.get(control.x) || 0) + 1;
			counts.set(control.x, n);
			if (n > perPoint) perPoint = n;
		}
		return perPoint * SLIDER_W + (perPoint - 1) * SLIDER_GAP + COL_SLACK;
	}

	function pointGap(points) {
		let gap = 0;
		for (let i = 1; i < points.length; i++) {
			const g = points[i] - points[i - 1];
			if (!gap || g < gap) gap = g;
		}
		return gap || 1;
	}
	function configure(s) {
		session = s;
		low = Infinity; high = -Infinity; influenceMax = 3;
		for (let n = 0; n < s.N; n++) {
			low = Math.min(low, s.base[n], s.target[n]);
			high = Math.max(high, s.base[n], s.target[n]);
			influenceMax = Math.max(influenceMax, Math.abs(s.target[n] - s.base[n]));
		}
		const padding = Math.max(1, (high - low) * 0.12);
		low -= padding; high += padding; influenceMax *= 1.4;
		resize();
	}
	function resize() {
		if (!session) return;
		geometry.colW = columnWidth(session);
		const rightPad = Math.ceil(geometry.colW / 2) + CHART_PAD;
		const avail = Math.max(0, viewport.clientWidth - SCROLL_PAD - geometry.left - rightPad);
		geometry.dx = Math.max(DX_MIN, geometry.colW / pointGap(session.points), avail / (session.N - 1));
		geometry.width = Math.ceil(geometry.left + (session.N - 1) * geometry.dx + rightPad);
		const ratio = window.devicePixelRatio || 1;
		canvas.width = Math.round(geometry.width * ratio);
		canvas.height = Math.round(geometry.height * ratio);
		canvas.style.width = geometry.width + 'px';
		canvas.style.height = geometry.height + 'px';
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
	}
	const xOf = n => geometry.left + n * geometry.dx;
	const yOf = value => top + (high - value) / (high - low) * plotHeight;
	const yInfluence = value => lowerTop + lowerHeight / 2 - value / influenceMax * lowerHeight / 2;
	function line(values, yMap, color, dash) {
		ctx.strokeStyle = color;
		ctx.lineWidth = 1.5;
		ctx.setLineDash(dash);
		ctx.beginPath();
		for (let n = 0; n < session.N; n++) {
			if (n) ctx.lineTo(xOf(n), yMap(values[n]));
			else ctx.moveTo(xOf(n), yMap(values[n]));
		}
		ctx.stroke();
		ctx.setLineDash(chartSolidDash);
	}
	function panel(y, height, min, max, activeX) {
		const right = xOf(session.N - 1);
		ctx.fillStyle = '#fff';
		ctx.fillRect(geometry.left - 6, y, right - geometry.left + 12, height);
		ctx.font = '10px ui-monospace, monospace';
		for (let i = 0; i <= 4; i++) {
			const py = y + i * height / 4;
			ctx.strokeStyle = '#ecece7';
			ctx.beginPath(); ctx.moveTo(geometry.left - 6, py); ctx.lineTo(right + 6, py); ctx.stroke();
			ctx.fillStyle = '#73746f';
			ctx.textAlign = 'right';
			ctx.fillText((max - i * (max - min) / 4).toFixed(1), geometry.left - 11, py + 3);
		}
		for (const point of session.points) {
			ctx.strokeStyle = '#e2e2db';
			ctx.beginPath(); ctx.moveTo(xOf(point), y); ctx.lineTo(xOf(point), y + height); ctx.stroke();
		}
		if (activeX === null) return;
		ctx.fillStyle = '#20252d08';
		ctx.fillRect(xOf(activeX), y, right - xOf(activeX) + 6, height);
		ctx.strokeStyle = '#a3a7aa';
		ctx.beginPath(); ctx.moveTo(xOf(activeX), y); ctx.lineTo(xOf(activeX), y + height); ctx.stroke();
	}
	function clip(y, height) {
		ctx.save(); ctx.beginPath();
		ctx.rect(geometry.left - 6, y, xOf(session.N - 1) - geometry.left + 12, height);
		ctx.clip();
	}
	function draw(s, visibility, activeX) {
		ctx.clearRect(0, 0, geometry.width, geometry.height);
		panel(top, plotHeight, low, high, activeX);
		panel(lowerTop, lowerHeight, -influenceMax, influenceMax, activeX);
		ctx.textAlign = 'left'; ctx.fillStyle = '#73746f'; ctx.font = '11px system-ui';
		ctx.fillText('RESULT / TARGET', geometry.left, 11);
		ctx.fillText('INFLUENCES + RESIDUAL', geometry.left, lowerTop - 10);
		clip(top, plotHeight);
		if (visibility.base) line(s.base, yOf, playgroundColors.base, chartBaseDash);
		line(s.target, yOf, playgroundColors.target, chartSolidDash);
		let offscale = 0, lowerOffscale = 0;
		for (let n = 0; n < s.N; n++) {
			const error = s.result[n] - s.target[n];
			const color = playgroundLossColor(error, s.tolerance);
			if (s.result[n] < low || s.result[n] > high) offscale++;
			let lowerClipped = visibility.delta && Math.abs(error) > influenceMax;
			for (let type = 0; type < 3; type++) if (visibility.types[type] && Math.abs(s.influence[type][n]) > influenceMax) lowerClipped = true;
			if (lowerClipped) lowerOffscale++;
			if (n < s.N - 1) {
				ctx.globalAlpha = 0.12; ctx.fillStyle = color;
				ctx.beginPath(); ctx.moveTo(xOf(n), yOf(s.target[n])); ctx.lineTo(xOf(n), yOf(s.result[n]));
				ctx.lineTo(xOf(n + 1), yOf(s.result[n + 1])); ctx.lineTo(xOf(n + 1), yOf(s.target[n + 1])); ctx.fill();
				ctx.globalAlpha = 1; ctx.strokeStyle = color; ctx.lineWidth = 2.2;
				ctx.beginPath(); ctx.moveTo(xOf(n), yOf(s.result[n])); ctx.lineTo(xOf(n + 1), yOf(s.result[n + 1])); ctx.stroke();
			}
			ctx.fillStyle = color; ctx.beginPath();
			ctx.arc(xOf(n), yOf(s.result[n]), s.points.includes(n) ? 3 : 1.7, 0, Math.PI * 2); ctx.fill();
		}
		ctx.restore();
		clip(lowerTop, lowerHeight);
		if (visibility.delta) for (let n = 0; n < s.N; n++) {
			const error = s.result[n] - s.target[n];
			const y = yInfluence(error), origin = yInfluence(0);
			ctx.fillStyle = playgroundLossColor(error, s.tolerance); ctx.globalAlpha = 0.5;
			ctx.fillRect(xOf(n) - 2, Math.min(y, origin), 4, Math.max(1, Math.abs(y - origin)));
		}
		ctx.globalAlpha = 1;
		for (let type = 0; type < 3; type++) if (visibility.types[type]) line(s.influence[type], yInfluence, playgroundColors.types[type], chartSolidDash);
		ctx.restore();
		for (let n = 0; n < s.N; n++) {
			ctx.fillStyle = playgroundLossColor(s.result[n] - s.target[n], s.tolerance);
			ctx.fillRect(xOf(n) - 2, 278, 4, 5);
		}
		ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#73746f';
		for (const point of s.points) ctx.fillText(point, xOf(point), 443);
		clipped.textContent = offscale || lowerOffscale ? `Outside fixed scale: ${offscale} result / ${lowerOffscale} influence samples` : 'Fixed level scale';
		const x = activeX === null ? 0 : activeX;
		readout.textContent = `x=${x}   target ${playgroundNumber(s.target[x])}   current ${playgroundNumber(s.result[x])}   Δ ${playgroundNumber(s.result[x] - s.target[x])}`;
		readout.style.color = playgroundLossColor(s.result[x] - s.target[x], s.tolerance);
	}
	canvas.addEventListener('pointermove', event => {
		if (!session) return;
		const rect = canvas.getBoundingClientRect();
		if (!rect.width) return;
		onActive(Math.max(0, Math.min(session.N - 1, Math.round(((event.clientX - rect.left) * geometry.width / rect.width - geometry.left) / geometry.dx))));
	});
	new ResizeObserver(() => { resize(); onResize(); }).observe(viewport);
	return { configure, draw, geometry };
}

const chartSolidDash = [];
const chartBaseDash = [4, 3];

if (typeof module !== 'undefined') module.exports = { playgroundChart };
