// owns: canvas plotting of base, target, current and per-type effect series, plus error coloring.
const View = (function () {
	const canvas = document.getElementById('canv');
	const ctx = canvas.getContext('2d');
	let W = 0, H = 0;
	const PAD = { l: 44, r: 12, t: 12, b: 22 };
	let dpr = 1;

	function resize() {
		dpr = window.devicePixelRatio || 1;
		const cssW = canvas.clientWidth || canvas.parentElement.clientWidth || 800;
		const cssH = 380;
		canvas.width = Math.round(cssW * dpr);
		canvas.height = Math.round(cssH * dpr);
		canvas.style.height = cssH + 'px';
		W = cssW; H = cssH;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}
	window.addEventListener('resize', () => { resize(); if (window.__refresh) window.__refresh(); });

	function bounds(App) {
		let lo = 0, hi = 0;
		const add = v => { if (v < lo) lo = v; if (v > hi) hi = v; };
		if (App.showBase) for (const v of App.baseline) add(v);
		if (App.showTarget) for (const v of App.target) add(v);
		if (App.showCurrent || App.showEffects) {
			const d = App.model.decompose(App.controls, App.baseline);
			if (App.showCurrent) for (const v of d.current) add(v);
			if (App.showEffects) for (const e of d.effects) for (const v of e.values) add(v);
		}
		const span = (hi - lo) || 1;
		lo -= span * 0.08; hi += span * 0.08;
		return { lo, hi };
	}

	function errColor(t) {
		// t in [0,1] -> green (good) to red (bad)
		t = t < 0 ? 0 : t > 1 ? 1 : t;
		const r = Math.round(34 + t * (239 - 34));
		const g = Math.round(197 - t * (197 - 68));
		const b = Math.round(94 - t * (94 - 68));
		return `rgb(${r},${g},${b})`;
	}

	function xAt(i, n) { return PAD.l + (W - PAD.l - PAD.r) * (n <= 1 ? 0 : i / (n - 1)); }
	function yAt(v, lo, hi) { return PAD.t + (H - PAD.t - PAD.b) * (1 - (v - lo) / (hi - lo)); }

	function poly(pts) {
		ctx.beginPath();
		for (let k = 0; k < pts.length; k++) {
			if (k === 0) ctx.moveTo(pts[k].x, pts[k].y);
			else ctx.lineTo(pts[k].x, pts[k].y);
		}
		ctx.stroke();
	}

	function draw(App) {
		if (!W) resize();
		ctx.clearRect(0, 0, W, H);
		const n = App.N;
		const { lo, hi } = bounds(App);
		// grid + y labels
		ctx.strokeStyle = COL.grid; ctx.fillStyle = COL.text;
		ctx.lineWidth = 1; ctx.font = '11px system-ui, sans-serif';
		ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
		const rows = 5;
		for (let r = 0; r <= rows; r++) {
			const v = lo + (hi - lo) * r / rows;
			const y = yAt(v, lo, hi);
			ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(W - PAD.r, y); ctx.stroke();
			ctx.fillText(v.toFixed(1), PAD.l - 6, y);
		}
		// x ticks
		ctx.textAlign = 'center'; ctx.textBaseline = 'top';
		for (let i = 0; i < n; i++) {
			if (n > 16 && i % 2) continue;
			ctx.fillText(String(i), xAt(i, n), H - PAD.b + 4);
		}

		const dec = App.model.decompose(App.controls, App.baseline);
		const pts = (arr) => { const p = []; for (let i = 0; i < n; i++) p.push({ x: xAt(i, n), y: yAt(arr[i], lo, hi) }); return p; };

		if (App.showBase) { ctx.strokeStyle = COL.base; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); poly(pts(dec.base)); ctx.setLineDash([]); }
		if (App.showTarget) { ctx.strokeStyle = COL.target; ctx.lineWidth = 2; ctx.setLineDash([6, 3]); poly(pts(App.target)); ctx.setLineDash([]); }

		if (App.showEffects) {
			ctx.lineWidth = 1.25;
			for (const e of dec.effects) { ctx.strokeStyle = e.color; poly(pts(e.values)); }
		}

		if (App.showCurrent) {
			ctx.strokeStyle = COL.current; ctx.lineWidth = 2.5; poly(pts(dec.current));
			// per-point error markers
			const tol = App.tolerance;
			const ref = Math.max(tol * 2, App.err.maxAbs, 1e-6);
			for (let i = 0; i < n; i++) {
				const err = Math.abs(App.target[i] - dec.current[i]);
				ctx.fillStyle = errColor(err / ref);
				ctx.beginPath();
				ctx.arc(xAt(i, n), yAt(dec.current[i], lo, hi), 3.2, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}

	function legend(App) {
		const el = document.getElementById('legend');
		if (!el) return;
		const items = [];
		if (App.showBase) items.push(['base', COL.base, true]);
		if (App.showTarget) items.push(['target', COL.target, true]);
		const d = App.model.decompose(App.controls, App.baseline);
		if (App.showEffects) for (const e of d.effects) items.push([e.label, e.color, false]);
		if (App.showCurrent) items.push(['current', COL.current, false]);
		el.innerHTML = items.map(([t, c, dash]) =>
			`<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px;font:11px system-ui">
				<span style="width:16px;height:0;border-top:3px ${dash ? 'dashed' : 'solid'} ${c}"></span>${t}</span>`
		).join('');
	}

	return {
		setup() { resize(); },
		draw(App) { draw(App); legend(App); }
	};
})();
